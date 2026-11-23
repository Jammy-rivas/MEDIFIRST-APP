const mongoose = require('mongoose');

const firstAidGuideSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  // Any category is allowed, so admins can add new ones.
  category: { type: String, required: true, trim: true, lowercase: true },
  description: { type: String, required: true },
  severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  steps: [{
    stepNumber: { type: Number, required: true },
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    warning: { type: String, default: '' },
  }],
  warnings: [String],
  whenToCallEmergency: [String],
  imageUrl: { type: String, default: '' },
  videoUrl: String,
  isOfflineAvailable: { type: Boolean, default: true },
  tags: [String],
  viewCount: { type: Number, default: 0 },
}, { timestamps: true });

firstAidGuideSchema.index({ title: 'text', description: 'text', tags: 'text' });

module.exports = mongoose.model('FirstAidGuide', firstAidGuideSchema);