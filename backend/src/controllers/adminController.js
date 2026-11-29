const User = require('../models/User');
const FirstAidGuide = require('../models/FirstAidGuide');
const { logSystemEvent } = require('../utils/systemLogger');

// GET /api/admin/stats
exports.getStats = async (req, res) => {
  try {
    const [users, admins, guides] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: 'admin' }),
      FirstAidGuide.countDocuments(),
    ]);
    res.json({
      success: true,
      data: { totalUsers: users, totalAdmins: admins, totalGuides: guides },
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
      actor: { userId: req.userId, role: 'admin' },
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
      actor: { userId: req.userId, role: 'admin' },
      target: { model: 'User', id: String(req.params.id) },
    });

    res.json({ success: true, message: 'User deleted.' });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};