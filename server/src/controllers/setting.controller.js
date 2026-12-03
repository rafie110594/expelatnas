// ============================================================
// Controller pengaturan klub
// ============================================================
const settingService = require('../services/setting.service');

async function getSettings(req, res, next) {
  try {
    res.json({ success: true, data: await settingService.getPublic() });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const club = await settingService.updateSettings(req.body, req.auth);
    res.json({ success: true, message: 'Pengaturan diperbarui', data: { club } });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSettings, updateSettings };
