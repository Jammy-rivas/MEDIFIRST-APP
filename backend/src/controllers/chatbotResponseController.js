const ChatbotResponse = require('../models/ChatbotResponse');
const { logSystemEvent, sanitizeDeviceName } = require('../utils/systemLogger');

const DISCLAIMER =
  '⚠️ Disclaimer: I am an AI assistant, not a licensed medical professional. This information is for general first-aid education and is not a substitute for professional medical advice, diagnosis, or treatment. In an emergency, call 911 or your local emergency number.';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const cleanKeywords = (value) => {
  const arr = Array.isArray(value) ? value : String(value || '').split(',');
  return arr.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean);
};

// Used by the AI chat. Returns the best active response for the question, or null.
// Highest priority is checked first, then the newest.
exports.findResponse = async (question) => {
  const text = String(question || '').toLowerCase();
  if (!text.trim()) return null;

  const list = await ChatbotResponse.find({ isActive: true })
    .sort({ priority: -1, createdAt: -1 })
    .lean();

  for (const r of list) {
    const hit = (r.keywords || []).some((kw) => {
      const k = String(kw || '').trim().toLowerCase();
      return k && new RegExp(`\\b${escapeRegex(k)}\\b`, 'i').test(text);
    });
    if (hit) return r;
  }
  return null;
};

// Adds the manuscript's disclaimer to answers that don't already have one.
exports.withDisclaimer = (answer) =>
  /disclaimer/i.test(answer) ? answer : `${answer}\n\n${DISCLAIMER}`;

// GET /api/admin/chatbot-responses
exports.list = async (req, res) => {
  try {
    const responses = await ChatbotResponse.find()
      .sort({ priority: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, responses });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not load responses.' });
  }
};

// POST /api/admin/chatbot-responses
exports.create = async (req, res) => {
  try {
    const { intent, answer, category, priority, isActive } = req.body || {};
    if (!intent || !answer) {
      return res.status(400).json({ success: false, message: 'Intent and answer are required.' });
    }

    const doc = await ChatbotResponse.create({
      intent: String(intent).trim(),
      answer: String(answer).trim(),
      category: String(category || '').trim(),
      keywords: cleanKeywords(req.body.keywords),
      priority: Number(priority) || 0,
      isActive: isActive !== false,
    });

    await logSystemEvent(req, {
      type: 'admin_action',
      action: 'chatbot_response_created',
      description: `Chatbot response "${doc.intent}" added`,
      device: { deviceName: sanitizeDeviceName(req.headers['x-device-name']) },
      actor: { userId: req.userId, role: 'admin' },
      target: { model: 'ChatbotResponse', id: String(doc._id) },
    });

    res.status(201).json({ success: true, response: doc });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'That intent already exists. Use a different intent name.' });
    }
    res.status(500).json({ success: false, message: 'Could not add the response.' });
  }
};

// PUT /api/admin/chatbot-responses/:id
exports.update = async (req, res) => {
  try {
    const b = req.body || {};
    const set = {};
    if (b.intent !== undefined) set.intent = String(b.intent).trim();
    if (b.answer !== undefined) set.answer = String(b.answer).trim();
    if (b.category !== undefined) set.category = String(b.category).trim();
    if (b.keywords !== undefined) set.keywords = cleanKeywords(b.keywords);
    if (b.priority !== undefined) set.priority = Number(b.priority) || 0;
    if (b.isActive !== undefined) set.isActive = !!b.isActive;

    const doc = await ChatbotResponse.findByIdAndUpdate(
      req.params.id,
      { $set: set },
      { new: true, runValidators: true }
    );
    if (!doc) return res.status(404).json({ success: false, message: 'Response not found.' });

    const action =
      b.isActive === undefined
        ? 'chatbot_response_updated'
        : doc.isActive
        ? 'chatbot_response_enabled'
        : 'chatbot_response_disabled';

    await logSystemEvent(req, {
      type: 'admin_action',
      action,
      description: `Chatbot response "${doc.intent}" ${action.replace('chatbot_response_', '')}`,
      actor: { userId: req.userId, role: 'admin' },
      device: { deviceName: sanitizeDeviceName(req.headers['x-device-name']) },
      target: { model: 'ChatbotResponse', id: String(doc._id) },
    });

    res.json({ success: true, response: doc });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'That intent already exists.' });
    }
    res.status(500).json({ success: false, message: 'Could not save the response.' });
  }
};

// DELETE /api/admin/chatbot-responses/:id
exports.remove = async (req, res) => {
  try {
    const doc = await ChatbotResponse.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Response not found.' });

    await logSystemEvent(req, {
      type: 'admin_action',
      action: 'chatbot_response_deleted',
      description: `Chatbot response "${doc.intent}" deleted`,
      actor: { userId: req.userId, role: 'admin' },
      device: { deviceName: sanitizeDeviceName(req.headers['x-device-name']) },
      target: { model: 'ChatbotResponse', id: String(doc._id) },
    });

    res.json({ success: true, message: 'Response deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not delete the response.' });
  }
};