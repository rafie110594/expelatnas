// ============================================================
// Skema validasi produk toko (Zod)
// Menerima JSON biasa maupun multipart (field datang sebagai string)
// ============================================================
const { z } = require('zod');

const multipartBool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .optional()
  .transform((v) => {
    if (v === true || v === 'true') return true;
    if (v === false || v === 'false') return false;
    return undefined;
  });

function parseJson(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch (err) {
    return value;
  }
}

const variantSchema = z.object({
  label: z.string().trim().min(1, 'Label varian wajib diisi').max(60),
  price: z.coerce
    .number()
    .int('Harga harus bilangan bulat')
    .min(0, 'Harga tidak boleh negatif')
    .max(1_000_000_000, 'Harga terlalu besar'),
});

const variantsList = z
  .array(variantSchema)
  .min(1, 'Minimal 1 varian')
  .max(30, 'Maksimal 30 varian')
  .superRefine((items, ctx) => {
    const seen = new Set();
    items.forEach((item, index) => {
      const key = item.label.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Label varian tidak boleh duplikat',
          path: [index, 'label'],
        });
      }
      seen.add(key);
    });
  });

const variantsRequired = z.preprocess(parseJson, variantsList);
const variantsOptional = z.preprocess(parseJson, variantsList.optional());

const removeImageIds = z.preprocess(
  parseJson,
  z.array(z.string().trim().min(1).max(60)).max(20).optional()
);

const createProductSchema = z.object({
  name: z.string().trim().min(3, 'Nama produk minimal 3 karakter').max(160),
  description: z.string().trim().max(3000).nullish(),
  variants: variantsRequired,
  isPublished: multipartBool.default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  imageUrl: z.string().trim().max(1000).nullish(),
});

const updateProductSchema = z
  .object({
    name: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(3000).nullish(),
    variants: variantsOptional,
    isPublished: multipartBool,
    sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
    imageUrl: z.string().trim().max(1000).nullish(),
    removeImageIds,
  })
  .refine((obj) => Object.values(obj).some((v) => v !== undefined), {
    message: 'Tidak ada perubahan yang dikirim',
  });

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(100).optional(),
  published: z.enum(['true', 'false']).optional(), // filter daftar admin
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  listQuerySchema,
  variantSchema,
};
