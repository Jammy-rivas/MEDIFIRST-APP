const mongoose = require('mongoose');

const systemLogSchema = new mongoose.Schema(
  {
    // login, security, admin_action, guide, hospital, broadcast, system
    type: {
      type: String,
      enum: ['login', 'security', 'admin_action', 'guide', 'hospital', 'broadcast', 'system'],
      default: 'system',
      index: true,
    },
    action: { type: String, required: true, trim: true },
    description: { type: String, default: '' },

    // Who did it
    actor: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, default: '' },
    },

    // What it was done to
    target: {
      model: { type: String, default: '' },
      id: { type: String, default: '' },
    },

    // Device name only (for example "Samsung Galaxy A54")
    deviceName: { type: String, default: '' },

    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

systemLogSchema.index({ createdAt: -1 });
systemLogSchema.index({ 'actor.userId': 1, createdAt: -1 });

module.exports = mongoose.model('SystemLog', systemLogSchema);