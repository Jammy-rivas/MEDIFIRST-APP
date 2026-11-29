const GuideView = require('../models/GuideView');

// POST /api/first-aid/view  (public: guests and users)
exports.recordView = async (req, res) => {
  try {
    const { guideKey, title, category } = req.body || {};
    if (!guideKey || typeof guideKey !== 'string' || guideKey.length > 100) {
      return res.status(400).json({ success: false, message: 'guideKey is required.' });
    }

    await GuideView.findOneAndUpdate(
      { guideKey },
      {
        $inc: { count: 1 },
        $set: {
          title: String(title || '').slice(0, 200),
          category: String(category || '').slice(0, 50),
          lastViewed: new Date(),
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );

    return res.json({ success: true });
  } catch (error) {
    console.error('Record guide view error:', error);
    return res.status(500).json({ success: false, message: 'Could not record view.' });
  }
};

// GET /api/admin/guide-views  (admin only)
exports.getGuideViews = async (req, res) => {
  try {
    const views = await GuideView.find().sort({ count: -1 }).lean();
    return res.json({ success: true, views });
  } catch (error) {
    console.error('Get guide views error:', error);
    return res.status(500).json({ success: false, message: 'Could not load guide views.' });
  }
};