const SystemLog = require('../models/SystemLog');
const { logSystemEvent } = require('../utils/systemLogger');

// GET /api/admin/system-logs?type=login&from=2026-11-01&to=2026-11-27&page=1&limit=20
exports.getSystemLogs = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const filter = {};

    if (req.query.type && req.query.type !== 'all') {
      filter.type = req.query.type;
    }

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) {
        // Include the whole "to" day
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const [logs, total] = await Promise.all([
      SystemLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SystemLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      logs,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    console.error('Get system logs error:', error);
    return res.status(500).json({ success: false, message: 'Could not load system logs.' });
  }
  exports.updateSystemSetting = async (req, res) => {
  try {
    const { key } = req.params;
    // ...your existing code that finds and saves the setting...
    const setting = await SystemSetting.findOneAndUpdate(/* existing args */);

    await logSystemEvent(req, {
      type: 'admin_action',
      action: 'setting_changed',
      description: `${key} changed`,
      actor: { userId: req.userId, role: 'admin' },
      target: { model: 'SystemSetting', id: key },
    });

    return res.json({ success: true, setting });
  } catch (error) {
    // ...existing error handling...
  }
};
};