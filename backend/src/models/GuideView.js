const mongoose = require('mongoose');

const guideViewSchema = new mongoose.Schema(
  {
    guideKey: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: '' },
    category: { type: String, default: '' },
    count: { type: Number, default: 0 },
    lastViewed: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GuideView', guideViewSchema);