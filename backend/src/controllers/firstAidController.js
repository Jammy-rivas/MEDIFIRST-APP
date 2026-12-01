const FirstAidGuide = require('../models/FirstAidGuide');
const { logSystemEvent } = require('../utils/systemLogger');
const { deviceOf, actorOf } = require('../utils/requestDevice');

// Logging never fails the request.
const safeLog = async (req, entry) => {
  try {
    await logSystemEvent(req, {
      ...entry,
      actor: await actorOf(req),
      device: { deviceName: await deviceOf(req) },
    });
  } catch (e) {
    console.error('System log failed:', e.message);
  }
};

exports.createGuide = async (req, res) => {
  try {
    const { title, category, description, severity, steps, warnings, whenToCallEmergency, isOfflineAvailable, tags, imageUrl, videoUrl } = req.body;
    if (!title || !category || !description) {
      return res.status(400).json({ success: false, message: 'Title, category, and description are required.' });
    }
    const guide = await FirstAidGuide.create({
      title: title.trim(),
      category: category.toLowerCase().trim(),
      description: description.trim(),
      severity: severity || 'medium',
      steps: Array.isArray(steps) ? steps : [],
      warnings: Array.isArray(warnings) ? warnings : [],
      whenToCallEmergency: Array.isArray(whenToCallEmergency) ? whenToCallEmergency : [],
      isOfflineAvailable: isOfflineAvailable !== false,
      tags: Array.isArray(tags) ? tags : [],
      imageUrl,
      videoUrl,
    });

    await safeLog(req, {
      type: 'guide',
      action: 'guide_created',
      description: `Created guide "${guide.title}"`,
      target: { model: 'FirstAidGuide', id: String(guide._id) },
    });

    res.status(201).json({ success: true, guide });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.updateGuide = async (req, res) => {
  try {
    const guide = await FirstAidGuide.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!guide) return res.status(404).json({ success: false, message: 'Guide not found.' });

    await safeLog(req, {
      type: 'guide',
      action: 'guide_updated',
      description: `Updated guide "${guide.title}"`,
      target: { model: 'FirstAidGuide', id: String(guide._id) },
    });

    res.json({ success: true, guide });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.deleteGuide = async (req, res) => {
  try {
    const g = await FirstAidGuide.findByIdAndDelete(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Guide not found.' });

    await safeLog(req, {
      type: 'guide',
      action: 'guide_deleted',
      description: `Deleted guide "${g.title}"`,
      target: { model: 'FirstAidGuide', id: String(g._id) },
    });

    res.json({ success: true, message: 'Guide deleted.' });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.getAllGuides = async (req, res) => {
  try {
    const { category, search, offline } = req.query;
    const query = {};
    if (category) query.category = category;
    if (offline === 'true') query.isOfflineAvailable = true;
    if (search) query.$text = { $search: search };

    const guides = await FirstAidGuide.find(query)
      .sort({ viewCount: -1, createdAt: -1 });

    res.json({ success: true, count: guides.length, guides });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getGuideById = async (req, res) => {
  try {
    const guide = await FirstAidGuide.findById(req.params.id);
    if (!guide) return res.status(404).json({ success: false, message: 'Guide not found' });
    guide.viewCount += 1;
    await guide.save({ validateBeforeSave: false });
    res.json({ success: true, guide });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getByCategory = async (req, res) => {
  try {
    const guides = await FirstAidGuide.find({ category: req.params.category });
    res.json({ success: true, count: guides.length, guides });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};