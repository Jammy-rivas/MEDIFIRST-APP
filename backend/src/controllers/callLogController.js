const CallLog = require('../models/CallLog');

// Shape the response the same way the app already expects (number, label, timestamp, source).
const formatLog = (log) => ({
  id:        log._id,
  number:    log.hotlineNumber,
  label:     log.hotlineName,
  timestamp: log.createdAt,
  status:    log.callStatus,
  source:    log.callSource || 'emergency',
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/call-logs
// Body: { hotlineName, hotlineNumber, callStatus? }
// ─────────────────────────────────────────────────────────────────────────────
exports.logCall = async (req, res) => {
  try {
    const { hotlineName, hotlineNumber, callStatus, source } = req.body;

    if (!hotlineName || !hotlineNumber) {
      return res.status(400).json({ success: false, message: 'hotlineName and hotlineNumber are required' });
    }

    const log = await CallLog.create({
      user: req.userId,
      hotlineName: String(hotlineName).slice(0, 100),
      hotlineNumber: String(hotlineNumber).slice(0, 30),
      callStatus: callStatus === 'Failed' ? 'Failed' : 'Completed',
      callSource: source ? String(source).slice(0, 50) : 'emergency',
    });

    res.status(201).json({ success: true, log: formatLog(log) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/call-logs?limit=50
// Returns the signed-in user's most recent calls, newest first.
// ─────────────────────────────────────────────────────────────────────────────
exports.getCallHistory = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const logs = await CallLog.find({ user: req.userId })
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({ success: true, logs: logs.map(formatLog) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/call-logs
// Clears only the signed-in user's own call history.
// ─────────────────────────────────────────────────────────────────────────────
exports.clearCallHistory = async (req, res) => {
  try {
    await CallLog.deleteMany({ user: req.userId });
    res.json({ success: true, message: 'Call history cleared' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};