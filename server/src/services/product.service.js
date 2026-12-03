// ============================================================
// Service produk toko — katalog publik (terbit) / admin (semua),
// CRUD + cover + foto tambahan + varian harga + audit
// ============================================================
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { writeAudit } = require('../utils/audit');
const { saveImage, removeImage } = require('../lib/storage');

const MAX_EXTRA_IMAGES = 5;

const VARIANT_ORDER = [{ sortOrder: 'asc' }, { label: 'asc' }];
const INCLUDE = {
  createdBy: { select: { fullName: true } },
  variants: { orderBy: VARIANT_ORDER },
};
const DETAIL_INCLUDE = {
  ...INCLUDE,
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
};

function variantItem(v) {
  return { id: v.id, label: v.label, price: v.price };
}

function imageItem(img) {
  return { id: img.id, imageUrl: img.imageUrl };
}

function priceRange(variants) {
  const prices = variants.map((v) => v.price);
  if (!prices.length) return { minPrice: 0, maxPrice: 0 };
  return { minPrice: Math.min(...prices), maxPrice: Math.max(...prices) };
}

function toItem(p) {
  const variants = (p.variants || []).map(variantItem);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    isPublished: p.isPublished,
    sortOrder: p.sortOrder,
    variants,
    ...priceRange(variants),
    createdBy: p.createdBy?.fullName || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function toDetail(p) {
  return {
    ...toItem(p),
    images: (p.images || []).map(imageItem),
  };
}

async function listPublic(query) {
  const { page, limit, search } = query;
  const where = {
    isPublished: true,
    ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: INCLUDE,
    }),
    prisma.product.count({ where }),
  ]);
  return {
    items: rows.map(toItem),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function listAdmin(query) {
  const { page, limit, search, published } = query;
  const where = {
    ...(published === 'true' ? { isPublished: true } : {}),
    ...(published === 'false' ? { isPublished: false } : {}),
    ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: INCLUDE,
    }),
    prisma.product.count({ where }),
  ]);
  return {
    items: rows.map(toItem),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function detail(id, viewer) {
  const item = await prisma.product.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  if (!item) throw ApiError.notFound('Produk tidak ditemukan');
  if (!item.isPublished && viewer?.role !== 'ADMIN') {
    throw ApiError.notFound('Produk tidak ditemukan');
  }
  return toDetail(item);
}

function variantData(items) {
  return items.map((v, index) => ({
    label: v.label,
    price: v.price,
    sortOrder: index,
  }));
}

async function create(data, files, actor) {
  const coverFile = files?.cover?.[0];
  const extraFiles = files?.images || [];
  if (extraFiles.length > MAX_EXTRA_IMAGES) {
    throw ApiError.badRequest(`Maksimal ${MAX_EXTRA_IMAGES} foto tambahan`);
  }

  let cover = null;
  if (coverFile) cover = await saveImage(coverFile.buffer, coverFile.mimetype);
  const imageUrl = cover ? cover.url : data.imageUrl || null;
  if (!imageUrl) {
    if (cover) await removeImage(cover.publicId);
    throw ApiError.badRequest('Foto utama produk wajib diunggah');
  }

  const savedExtras = [];
  try {
    for (const file of extraFiles) {
      savedExtras.push(await saveImage(file.buffer, file.mimetype));
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const item = await tx.product.create({
          data: {
            name: data.name,
            description: data.description || null,
            imageUrl,
            imagePublicId: cover ? cover.publicId : null,
            isPublished: data.isPublished !== undefined ? data.isPublished : true,
            sortOrder: data.sortOrder || 0,
            createdById: actor.id,
            variants: { create: variantData(data.variants) },
            ...(savedExtras.length
              ? {
                  images: {
                    create: savedExtras.map((saved, index) => ({
                      imageUrl: saved.url,
                      publicId: saved.publicId,
                      sortOrder: index,
                    })),
                  },
                }
              : {}),
          },
          include: DETAIL_INCLUDE,
        });

        await writeAudit(tx, {
          adminId: actor.id,
          action: 'PRODUCT_CREATE',
          entity: 'Product',
          entityId: item.id,
          after: {
            name: item.name,
            isPublished: item.isPublished,
            variants: data.variants,
          },
          note: 'Produk dibuat',
        });
        return item;
      },
      { timeout: 10000 }
    );

    return toDetail(created);
  } catch (err) {
    await Promise.all(
      [cover, ...savedExtras].filter(Boolean).map((saved) => removeImage(saved.publicId))
    );
    throw err;
  }
}

async function update(id, data, files, actor) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { images: true },
  });
  if (!existing) throw ApiError.notFound('Produk tidak ditemukan');

  const coverFile = files?.cover?.[0];
  const extraFiles = files?.images || [];
  const removeIds = Array.isArray(data.removeImageIds) ? data.removeImageIds : [];
  const removeRows = existing.images.filter((img) => removeIds.includes(img.id));

  if (existing.images.length - removeRows.length + extraFiles.length > MAX_EXTRA_IMAGES) {
    throw ApiError.badRequest(`Maksimal ${MAX_EXTRA_IMAGES} foto tambahan`);
  }

  let cover = null;
  if (coverFile) cover = await saveImage(coverFile.buffer, coverFile.mimetype);

  const savedExtras = [];
  try {
    for (const file of extraFiles) {
      savedExtras.push(await saveImage(file.buffer, file.mimetype));
    }

    const patch = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.description !== undefined) patch.description = data.description || null;
    if (data.isPublished !== undefined) patch.isPublished = data.isPublished;
    if (data.sortOrder !== undefined) patch.sortOrder = data.sortOrder;
    if (cover) {
      patch.imageUrl = cover.url;
      patch.imagePublicId = cover.publicId;
    } else if (data.imageUrl !== undefined) {
      patch.imageUrl = data.imageUrl || null;
      patch.imagePublicId = null;
    }

    const maxSort = existing.images.reduce((max, img) => Math.max(max, img.sortOrder), -1);

    const updated = await prisma.$transaction(
      async (tx) => {
        if (data.variants !== undefined) {
          await tx.productVariant.deleteMany({ where: { productId: id } });
          if (data.variants.length) {
            await tx.productVariant.createMany({
              data: variantData(data.variants).map((v) => ({ ...v, productId: id })),
            });
          }
        }

        if (removeRows.length) {
          await tx.productImage.deleteMany({
            where: { id: { in: removeRows.map((img) => img.id) } },
          });
        }

        if (savedExtras.length) {
          await tx.productImage.createMany({
            data: savedExtras.map((saved, index) => ({
              productId: id,
              imageUrl: saved.url,
              publicId: saved.publicId,
              sortOrder: maxSort + 1 + index,
            })),
          });
        }

        const item = await tx.product.update({
          where: { id },
          data: patch,
          include: DETAIL_INCLUDE,
        });

        await writeAudit(tx, {
          adminId: actor.id,
          action: 'PRODUCT_UPDATE',
          entity: 'Product',
          entityId: id,
          before: {
            name: existing.name,
            isPublished: existing.isPublished,
            imageUrl: existing.imageUrl,
          },
          after: {
            name: item.name,
            isPublished: item.isPublished,
            imageUrl: item.imageUrl,
          },
          note: 'Produk diperbarui',
        });
        return item;
      },
      { timeout: 10000 }
    );

    if (cover && existing.imagePublicId) await removeImage(existing.imagePublicId);
    for (const img of removeRows) await removeImage(img.publicId);
    return toDetail(updated);
  } catch (err) {
    await Promise.all(
      [cover, ...savedExtras].filter(Boolean).map((saved) => removeImage(saved.publicId))
    );
    throw err;
  }
}

async function remove(id, actor) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { images: true },
  });
  if (!existing) throw ApiError.notFound('Produk tidak ditemukan');

  await prisma.$transaction(
    async (tx) => {
      await tx.product.delete({ where: { id } });
      await writeAudit(tx, {
        adminId: actor.id,
        action: 'PRODUCT_DELETE',
        entity: 'Product',
        entityId: id,
        before: { name: existing.name, isPublished: existing.isPublished },
        note: 'Produk dihapus',
      });
    },
    { timeout: 10000 }
  );

  await removeImage(existing.imagePublicId);
  for (const img of existing.images) await removeImage(img.publicId);
  return { id, deleted: true };
}

module.exports = { listPublic, listAdmin, detail, create, update, remove };
