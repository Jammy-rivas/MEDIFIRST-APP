const mongoose = require('mongoose');

// Matches Table 12 (Chatbot Responses) in the manuscript.
const chatbotResponseSchema = new mongoose.Schema(
  {
    intent: { type: String, required: true, unique: true, trim: true },
    keywords: { type: [String], default: [] },
    answer: { type: String, required: true },
    category: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    priority: { type: Number, default: 0 },
  },
  { timestamps: true }
);

chatbotResponseSchema.index({ isActive: 1, priority: -1 });

module.exports = mongoose.model('ChatbotResponse', chatbotResponseSchema);