// ============================================================
// Route pengaturan — /api/settings
//   Publik : info klub + ringkasan
//   ADMIN  : ubah pengaturan klub (poin, registrasi, jadwal)
// ============================================================
const router = require('express').Router();

const controller = require('../controllers/setting.controller');
const validate = require('../middlewares/validate');
const { publicCache } = require('../middlewares/publicCache');
const { requireAuth, requireRole } = require('../middlewares/auth.middleware');
const { updateSettingsSchema } = require('../validators/setting.validator');

const adminOnly = [requireAuth, requireRole('ADMIN')];

// GET /api/settings — publik (info klub + ringkasan)
router.get('/', publicCache(60, 300), controller.getSettings);

// PATCH /api/settings — admin (aturan poin, registrasi, tie-break, jadwal)
router.patch('/', ...adminOnly, validate(updateSettingsSchema), controller.updateSettings);

module.exports = router;
