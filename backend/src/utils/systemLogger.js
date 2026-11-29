const SystemLog = require('../models/SystemLog');

// Keeps only the device name, shortened and as plain text.
const sanitizeDeviceName = (device) => {
  const name = device && typeof device.deviceName === 'string' ? device.deviceName : '';
  return name.trim().slice(0, 100);
};

// Writes one entry. Never throws, so a logging problem cannot break the request.
const logSystemEvent = async (req, {
  type = 'system',
  action,
  description = '',
  actor = {},
  target = {},
  device = {},
  meta = {},
}) => {
  try {
    await SystemLog.create({
      type,
      action,
      description,
      actor: {
        userId: actor.userId || null,
        name: actor.name || '',
        email: actor.email || '',
        role: actor.role || '',
      },
      target: {
        model: target.model || '',
        id: target.id ? String(target.id) : '',
      },
      deviceName: sanitizeDeviceName(device),
      meta,
    });
  } catch (err) {
    console.error('System log failed:', err.message);
  }
};

module.exports = { logSystemEvent, sanitizeDeviceName };