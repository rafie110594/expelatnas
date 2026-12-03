// ============================================================
// Unit test skema validasi Zod — guard bisnis sebelum DB
// ============================================================
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createMatchSchema,
  correctMatchSchema,
  resetMatchesSchema,
} = require('../../src/validators/match.validator');
const { createMemberSchema } = require('../../src/validators/member.validator');
const { updateSettingsSchema } = require('../../src/validators/setting.validator');
const {
  leaderboardQuerySchema,
} = require('../../src/validators/leaderboard.validator');
const {
  createGallerySchema,
  listQuerySchema: galleryListQuerySchema,
} = require('../../src/validators/gallery.validator');
const {
  createProductSchema,
  updateProductSchema,
} = require('../../src/validators/product.validator');

const VALID_MATCH = {
  title: 'Laga Placement Kamis',
  matchType: 'DOUBLES',
  teamA: ['user-a', 'user-c'],
  teamB: ['user-b', 'user-d'],
  teamAScore: 21,
  teamBScore: 15,
};

// ---------- createMatchSchema ----------

test('match valid diterima', () => {
  const r = createMatchSchema.safeParse(VALID_MATCH);
  assert.equal(r.success, true);
});

test('skor seri ditolak — harus ada pemenang', () => {
  const r = createMatchSchema.safeParse({ ...VALID_MATCH, teamBScore: 21 });
  assert.equal(r.success, false);
});

test('pemain yang sama di kedua tim ditolak', () => {
  const r = createMatchSchema.safeParse({
    ...VALID_MATCH,
    teamA: ['user-a', 'user-x'],
    teamB: ['user-a', 'user-y'],
  });
  assert.equal(r.success, false);
});

test('setiap tim wajib tepat 2 pemain', () => {
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, teamA: [] }).success, false);
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, teamA: ['a'] }).success, false);
  assert.equal(
    createMatchSchema.safeParse({ ...VALID_MATCH, teamA: ['a', 'b', 'c'] }).success,
    false
  );
});

test('skor di luar 0-999 atau negatif ditolak', () => {
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, teamAScore: 1000 }).success, false);
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, teamAScore: -1 }).success, false);
});

test('matchType selain DOUBLES ditolak', () => {
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, matchType: 'SINGLE' }).success, false);
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, matchType: 'CLUB' }).success, false);
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, matchType: 'TRIPLE' }).success, false);
});

test('judul minimal 3 karakter', () => {
  assert.equal(createMatchSchema.safeParse({ ...VALID_MATCH, title: 'ab' }).success, false);
});

// ---------- correctMatchSchema ----------

test('koreksi valid diterima', () => {
  const r = correctMatchSchema.safeParse({
    teamAScore: 15,
    teamBScore: 21,
    reason: 'Input skor terbalik saat pencatatan awal',
  });
  assert.equal(r.success, true);
});

test('koreksi tanpa alasan atau alasan < 5 karakter ditolak', () => {
  assert.equal(
    correctMatchSchema.safeParse({ teamAScore: 15, teamBScore: 21, reason: 'sal' }).success,
    false
  );
  assert.equal(
    correctMatchSchema.safeParse({ teamAScore: 15, teamBScore: 21 }).success,
    false
  );
});

test('koreksi ke skor seri ditolak', () => {
  const r = correctMatchSchema.safeParse({
    teamAScore: 21,
    teamBScore: 21,
    reason: 'Koreksi menuju seri tidak sah',
  });
  assert.equal(r.success, false);
});

// ---------- resetMatchesSchema ----------

test('reset semua skor: wajib konfirmasi RESET', () => {
  assert.equal(resetMatchesSchema.safeParse({ confirm: 'RESET' }).success, true);
  assert.equal(resetMatchesSchema.safeParse({ confirm: 'reset' }).success, false);
  assert.equal(resetMatchesSchema.safeParse({ confirm: 'HAPUS' }).success, false);
  assert.equal(resetMatchesSchema.safeParse({}).success, false);
});

test('reset semua skor: catatan opsional maksimal 500 karakter', () => {
  assert.equal(
    resetMatchesSchema.safeParse({ confirm: 'RESET', reason: 'Reset akhir periode' }).success,
    true
  );
  assert.equal(
    resetMatchesSchema.safeParse({ confirm: 'RESET', reason: 'x'.repeat(501) }).success,
    false
  );
});

// ---------- leaderboardQuerySchema ----------

test('leaderboard: sort hanya score|wins, poin legacy ditolak', () => {
  assert.equal(leaderboardQuerySchema.safeParse({ sort: 'score' }).success, true);
  assert.equal(leaderboardQuerySchema.safeParse({ sort: 'wins' }).success, true);
  assert.equal(leaderboardQuerySchema.safeParse({ sort: 'points' }).success, false);
});

// ---------- createMemberSchema ----------

test('buat member: password minimal 8 & email wajib', () => {
  assert.equal(
    createMemberSchema.safeParse({
      fullName: 'Tester Baru',
      email: 'tester@example.com',
      password: 'short',
    }).success,
    false
  );
  const ok = createMemberSchema.safeParse({
    fullName: 'Tester Baru',
    email: 'tester@example.com',
    password: 'Password123',
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.initialPoints, undefined);
});

// ---------- updateSettingsSchema ----------

test('field poin legacy diabaikan (tidak lagi dikenal)', () => {
  const r = updateSettingsSchema.safeParse({
    pointsWin: 5,
    pointsLoss: -3,
    registrationOpen: true,
  });
  assert.equal(r.success, true);
  assert.equal(r.data.pointsWin, undefined);
  assert.equal(r.data.pointsLoss, undefined);
});

test('patch kosong ditolak (harus ada perubahan)', () => {
  assert.equal(updateSettingsSchema.safeParse({}).success, false);
});

test('registrationOpen boolean', () => {
  assert.equal(updateSettingsSchema.safeParse({ registrationOpen: true }).success, true);
  assert.equal(updateSettingsSchema.safeParse({ registrationOpen: 'yes' }).success, false);
});

// ---------- Jadwal latihan ----------

test('jadwal latihan: hari, jam, lokasi, dan link maps valid', () => {
  const r = updateSettingsSchema.safeParse({
    trainingDays: 'Jumat,Sabtu,Minggu',
    trainingStart: '19:00',
    trainingEnd: '22:00',
    trainingLocation: 'GOR Tameklan',
    trainingMapUrl: 'https://maps.app.goo.gl/KN6pikgbKQdZ7BB36',
  });
  assert.equal(r.success, true);
});

test('jadwal latihan: format jam salah ditolak', () => {
  assert.equal(updateSettingsSchema.safeParse({ trainingStart: '7pm' }).success, false);
  assert.equal(updateSettingsSchema.safeParse({ trainingEnd: 'abc' }).success, false);
});

// ---------- Galeri ----------

test('galeri: kategori default MABAR dan kategori valid diterima', () => {
  const def = createGallerySchema.safeParse({ title: 'Mabar Rabu' });
  assert.equal(def.success, true);
  assert.equal(def.data.category, 'MABAR');

  const sparing = createGallerySchema.safeParse({ title: 'Sparing Sabtu', category: 'SPARING' });
  assert.equal(sparing.success, true);
  assert.equal(sparing.data.category, 'SPARING');
});

test('galeri: kategori tidak dikenal ditolak', () => {
  assert.equal(createGallerySchema.safeParse({ title: 'Mabar', category: 'NOPE' }).success, false);
});

test('galeri: filter kategori pada query', () => {
  assert.equal(galleryListQuerySchema.safeParse({ category: 'MABAR' }).success, true);
  assert.equal(galleryListQuerySchema.safeParse({ category: 'NOPE' }).success, false);
});

// ---------- Produk toko ----------

const VALID_PRODUCT = {
  name: 'Jersey Training PB',
  variants: [{ label: 'M', price: 150000 }],
  imageUrl: 'https://example.com/jersey.jpg',
};

test('produk: produk valid diterima & default terbit', () => {
  const r = createProductSchema.safeParse(VALID_PRODUCT);
  assert.equal(r.success, true);
  assert.equal(r.data.isPublished, true);
});

test('produk: varian berupa string JSON multipart diurai', () => {
  const r = createProductSchema.safeParse({
    name: 'Shuttlecock',
    imageUrl: 'https://example.com/kok.jpg',
    variants: JSON.stringify([{ label: '1 tube', price: 95000 }]),
    isPublished: 'false',
  });
  assert.equal(r.success, true);
  assert.equal(r.data.variants.length, 1);
  assert.equal(r.data.variants[0].price, 95000);
  assert.equal(r.data.isPublished, false);
});

test('produk: minimal 1 varian wajib', () => {
  assert.equal(createProductSchema.safeParse({ ...VALID_PRODUCT, variants: [] }).success, false);
});

test('produk: label varian duplikat ditolak', () => {
  const r = createProductSchema.safeParse({
    ...VALID_PRODUCT,
    variants: [
      { label: 'M', price: 100000 },
      { label: 'm', price: 120000 },
    ],
  });
  assert.equal(r.success, false);
});

test('produk: harga varian harus bilangan bulat >= 0', () => {
  assert.equal(
    createProductSchema.safeParse({
      ...VALID_PRODUCT,
      variants: [{ label: 'M', price: -1 }],
    }).success,
    false
  );
  assert.equal(
    createProductSchema.safeParse({
      ...VALID_PRODUCT,
      variants: [{ label: 'M', price: 1000.5 }],
    }).success,
    false
  );
});

test('produk: nama minimal 3 karakter', () => {
  assert.equal(
    createProductSchema.safeParse({ ...VALID_PRODUCT, name: 'ab' }).success,
    false
  );
});

test('produk: patch kosong ditolak & removeImageIds diurai', () => {
  assert.equal(updateProductSchema.safeParse({}).success, false);
  const r = updateProductSchema.safeParse({
    removeImageIds: JSON.stringify(['img-1', 'img-2']),
  });
  assert.equal(r.success, true);
  assert.deepEqual(r.data.removeImageIds, ['img-1', 'img-2']);
});
