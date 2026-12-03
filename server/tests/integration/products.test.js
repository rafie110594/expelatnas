// ============================================================
// Test integrasi katalog produk toko (Express app langsung)
// Membuat produk uji, lalu menghapusnya kembali di akhir.
// ============================================================
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../src/app');
const prisma = require('../../src/config/prisma');

const ADMIN = { email: 'admin@pbexpelatnas.id', password: 'Admin12345!' };
const MEMBER = { email: 'anthony@pbexpelatnas.id', password: 'Member12345!' };

let adminToken;
let memberToken;
const createdIds = [];

function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

before(async () => {
  const a = await request(app).post('/api/auth/login').send(ADMIN).expect(200);
  adminToken = a.body.data.accessToken;

  const m = await request(app).post('/api/auth/login').send(MEMBER).expect(200);
  memberToken = m.body.data.accessToken;
});

after(async () => {
  if (createdIds.length) {
    await prisma.product.deleteMany({ where: { id: { in: createdIds } } });
  }
  await prisma.$disconnect();
});

test('GET /api/products publik → 200 + bentuk pagination', async () => {
  const res = await request(app).get('/api/products').expect(200);
  assert.equal(res.body.success, true);
  assert.ok(Array.isArray(res.body.data.items));
  assert.ok(res.body.data.pagination);
  for (const item of res.body.data.items) {
    assert.equal(item.isPublished, true);
    assert.ok(Array.isArray(item.variants));
    assert.equal(typeof item.minPrice, 'number');
    assert.equal(typeof item.maxPrice, 'number');
  }
});

test('GET /api/products/all tanpa token → 401, member → 403', async () => {
  await request(app).get('/api/products/all').expect(401);
  await request(app).get('/api/products/all').set(bearer(memberToken)).expect(403);
});

test('POST /api/products tanpa token → 401', async () => {
  await request(app)
    .post('/api/products')
    .send({ name: 'Produk Gelap', variants: [{ label: 'M', price: 1000 }] })
    .expect(401);
});

test('siklus produk: buat → detail → ubah → draf → hapus', async () => {
  const name = `Produk Uji ${Date.now()}`;

  const created = await request(app)
    .post('/api/products')
    .set(bearer(adminToken))
    .send({
      name,
      description: 'Produk untuk pengujian otomatis.',
      imageUrl: 'https://example.com/produk-uji.jpg',
      variants: [
        { label: 'M', price: 150000 },
        { label: 'XL', price: 170000 },
      ],
    })
    .expect(201);

  const item = created.body.data;
  createdIds.push(item.id);
  assert.equal(item.name, name);
  assert.equal(item.isPublished, true);
  assert.equal(item.variants.length, 2);
  assert.equal(item.minPrice, 150000);
  assert.equal(item.maxPrice, 170000);

  const detail = await request(app).get(`/api/products/${item.id}`).expect(200);
  assert.equal(detail.body.data.id, item.id);
  assert.ok(Array.isArray(detail.body.data.images));

  const updated = await request(app)
    .patch(`/api/products/${item.id}`)
    .set(bearer(adminToken))
    .send({
      isPublished: false,
      variants: [{ label: 'L', price: 160000 }],
    })
    .expect(200);

  assert.equal(updated.body.data.isPublished, false);
  assert.equal(updated.body.data.variants.length, 1);
  assert.equal(updated.body.data.variants[0].label, 'L');
  assert.equal(updated.body.data.minPrice, 160000);

  await request(app).get(`/api/products/${item.id}`).expect(404);

  const asAdmin = await request(app)
    .get(`/api/products/${item.id}`)
    .set(bearer(adminToken))
    .expect(200);
  assert.equal(asAdmin.body.data.isPublished, false);

  await request(app)
    .delete(`/api/products/${item.id}`)
    .set(bearer(adminToken))
    .expect(200);

  const gone = await request(app)
    .get(`/api/products/${item.id}`)
    .set(bearer(adminToken))
    .expect(404);
  assert.equal(gone.body.success, false);

  const idx = createdIds.indexOf(item.id);
  if (idx !== -1) createdIds.splice(idx, 1);
});
