const User = require('../models/User');
const FirstAidGuide = require('../models/FirstAidGuide');
const { logSystemEvent, sanitizeDeviceName } = require('../utils/systemLogger');
const { deviceOf, actorOf } = require('../utils/requestDevice');
const BUILTIN_CATEGORIES = ['cpr', 'choking', 'burns', 'bleeding', 'fractures', 'seizures', 'stroke'];

const normCat = (c = '') => {
  const v = String(c).toLowerCase().trim();
  return v === 'seizure' ? 'seizures' : v;
};

// Who performed the action, shown in System Logs.
const adminActor = async (req) => {
  const u = await User.findById(req.userId).select('firstName lastName email role').lean();
  return {
    userId: req.userId,
    name: u ? `${u.firstName} ${u.lastName}`.trim() : '',
    email: u?.email || '',
    role: u?.role || 'admin',
  };
};

// GET /api/admin/stats
// The guide count is the 7 built-in guides plus each visible guide the admin added.
// Saved pictures for a built-in guide are not counted again.
exports.getStats = async (req, res) => {
  try {
    const [users, admins, guides] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: 'admin' }),
      FirstAidGuide.find({}).select('category tags').lean(),
    ]);

    const extras = guides.filter((g) => {
      const tags = g.tags || [];
      if (tags.includes('builtin')) return false;
      if (tags.includes('hidden')) return false;
      return !BUILTIN_CATEGORIES.includes(normCat(g.category));
    });

    res.json({
      success: true,
      data: {
        totalUsers: users,
        totalAdmins: admins,
        totalGuides: BUILTIN_CATEGORIES.length + extras.length,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

// GET /api/admin/users
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

// PATCH /api/admin/users/:id/active  (toggle isActive)
exports.setUserActive = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot deactivate an admin account.' });
    }

    const active = req.body.isActive === undefined ? !user.isActive : !!req.body.isActive;
    user.isActive = active;
    await user.save();

    const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();

    // Admin log (shows under System Logs → Admin)
    await logSystemEvent(req, {
      type: 'admin_action',
      action: active ? 'user_enabled' : 'user_disabled',
      description: `${active ? 'Enabled' : 'Disabled'} account of ${name} (${user.email})`,
      device: { deviceName: await deviceOf(req) },
      actor: await actorOf(req),
      target: { model: 'User', id: String(user._id) },
    });

    res.json({
      success: true,
      message: `User ${active ? 'activated' : 'deactivated'}.`,
      user: { _id: user._id, isActive: user.isActive },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

// DELETE /api/admin/users/:id
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot delete an admin account.' });
    }

    const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    const email = user.email;

    await User.findByIdAndDelete(req.params.id);

    // Admin log (shows under System Logs → Admin)
    await logSystemEvent(req, {
      type: 'admin_action',
      action: 'user_deleted',
      description: `Deleted account of ${name} (${email})`,
      device: { deviceName: await deviceOf(req) },
      actor: await actorOf(req),
      target: { model: 'User', id: String(req.params.id) },
    });

    res.json({ success: true, message: 'User deleted.' });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};