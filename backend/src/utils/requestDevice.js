const mongoose = require('mongoose');
const SystemLog = require('../models/SystemLog');
const User = require('../models/User');
const { sanitizeDeviceName } = require('./systemLogger');

// Matches the user ID whether it is stored as text or as an ObjectId.
const userIdQuery = (id) => {
  const s = String(id);
  const forms = [s];
  if (mongoose.Types.ObjectId.isValid(s)) forms.push(new mongoose.Types.ObjectId(s));
  return { $in: forms };
};

// The device for this request: the header if the app sent one,
// otherwise the device of this user's most recent login.
const deviceOf = async (req) => {
  const fromHeader = sanitizeDeviceName({ deviceName: req.headers['x-device-name'] || '' });
  if (fromHeader) return fromHeader;

  try {
    const last = await SystemLog.findOne({
      'actor.userId': userIdQuery(req.userId),
      action: 'login_success',
    })
      .sort({ createdAt: -1 })
      .select('deviceName')
      .lean();

    console.log('[device] user', String(req.userId), '-> last login device:', last?.deviceName || '(none found)');
    return last?.deviceName || '';
  } catch (e) {
    console.error('[device] lookup failed:', e.message);
    return '';
  }
};

// Who performed the action, shown in System Logs.
const actorOf = async (req) => {
  const u = await User.findById(req.userId).select('firstName lastName email role').lean();
  return {
    userId: req.userId,
    name: u ? `${u.firstName} ${u.lastName}`.trim() : '',
    email: u?.email || '',
    role: u?.role || 'admin',
  };
};

module.exports = { deviceOf, actorOf };