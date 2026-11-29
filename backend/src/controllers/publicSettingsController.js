const SystemSetting = require('../models/SystemSetting');

// GET /api/settings/public (no login needed, so guests can read it too)
exports.getPublicSettings = async (req, res) => {
  try {
    const list = await SystemSetting.find({}).select('settingKey isEnabled').lean();
    const settings = {};
    list.forEach((item) => {
      settings[item.settingKey] = item.isEnabled !== false;
    });
    return res.json({ success: true, settings });
  } catch (error) {
    console.error('Public settings error:', error);
    return res.status(500).json({ success: false, message: 'Could not load settings.' });
  }
};