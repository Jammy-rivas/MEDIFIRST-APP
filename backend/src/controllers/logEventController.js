const User = require('../models/User');
const { logSystemEvent } = require('../utils/systemLogger');

// Allowed actions. The server chooses the log type, so the app cannot pick "admin_action".
const ALLOWED = {
  guide_viewed:             { type: 'guide',   text: 'opened a first aid guide' },
  hospital_searched:        { type: 'hospital', text: 'searched nearby hospitals' },
  hospital_directions_opened: { type: 'hospital', text: 'opened directions to a hospital' },
  emergency_sms_opened:     { type: 'system',  text: 'opened the emergency SMS with location' },
  chatbot_question_sent:    { type: 'system',  text: 'asked the AI chatbot a question' },
  report_submitted:         { type: 'system',  text: 'submitted feedback or a report' },
  profile_updated:          { type: 'system',  text: 'updated the medical profile' },
  emergency_contact_added:  { type: 'system',  text: 'added an emergency contact' },
};

// POST /api/logs/event (signed-in registered users only)
exports.recordEvent = async (req, res) => {
  try {
    const action = String(req.body?.action || '');
    const rule = ALLOWED[action];
    if (!rule) {
      return res.status(400).json({ success: false, message: 'Unknown event.' });
    }

    const user = await User.findById(req.userId).select('firstName lastName email role').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();

    await logSystemEvent(req, {
      type: rule.type,
      action,
      description: `${name} ${rule.text}`,
      actor: { userId: user._id, name, email: user.email, role: user.role },
      device: { deviceName: req.body?.device?.deviceName || '' },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Record event error:', error);
    return res.status(500).json({ success: false, message: 'Could not record event.' });
  }
};