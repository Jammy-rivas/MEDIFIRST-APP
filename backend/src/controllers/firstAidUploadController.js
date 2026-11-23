// POST /api/first-aid/upload (multipart form, field name "image")
exports.uploadGuideImage = (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image received.' });
  }
  // BACKEND_URL is set on Railway. Locally, the request's own host is used.
  const base = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
  const url = `${base}/uploads/guides/${req.file.filename}`;
  res.status(201).json({ success: true, url });
};