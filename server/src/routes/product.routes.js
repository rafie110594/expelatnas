// ============================================================
// Route produk toko — /api/products
//   Publik : daftar & detail produk terbit
//   ADMIN  : daftar semua status, buat, ubah, hapus
// ============================================================
const router = require('express').Router();

const controller = require('../controllers/product.controller');
const validate = require('../middlewares/validate');
const { publicCache } = require('../middlewares/publicCache');
const { productUpload } = require('../middlewares/upload');
const { requireAuth, requireRole, optionalAuth } = require('../middlewares/auth.middleware');
const {
  listQuerySchema,
  createProductSchema,
  updateProductSchema,
} = require('../validators/product.validator');

const adminOnly = [requireAuth, requireRole('ADMIN')];
const productFiles = productUpload.fields([
  { name: 'cover', maxCount: 1 },
  { name: 'images', maxCount: 5 },
]);

// GET /api/products — publik, hanya produk terbit
router.get('/', publicCache(30, 120), validate(listQuerySchema, 'query'), controller.list);

// GET /api/products/all — admin, semua status (?published=true|false)
router.get('/all', ...adminOnly, validate(listQuerySchema, 'query'), controller.listAdmin);

// POST /api/products — admin (multipart cover + images, atau JSON dengan imageUrl)
router.post('/', ...adminOnly, productFiles, validate(createProductSchema), controller.create);

// GET /api/products/:id — terbit = publik, draf = admin saja
router.get('/:id', publicCache(30, 120), optionalAuth, controller.detail);

// PATCH /api/products/:id — admin (ganti cover / tambah foto / hapus foto / varian)
router.patch(
  '/:id',
  ...adminOnly,
  productFiles,
  validate(updateProductSchema),
  controller.update
);

// DELETE /api/products/:id — admin (record + semua file)
router.delete('/:id', ...adminOnly, controller.remove);

module.exports = router;
