const mongoose = require('mongoose');

// Matches the "One-Tap Emergency Calls" table in the manuscript (Table 8).
const callLogSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  hotlineName:   { type: String, required: true, trim: true },
  hotlineNumber: { type: String, required: true, trim: true },
  callStatus:    { type: String, enum: ['Completed', 'Failed'], default: 'Completed' },
  callSource:    { type: String, default: 'emergency' },
}, {
  timestamps: { createdAt: 'createdAt', updatedAt: false },
  collection: 'one_tap_emergency_calls',
});

module.exports = mongoose.model('CallLog', callLogSchema);