const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Saves to backend/uploads/guides, which app.js already serves at /uploads.
const DIR = path.join(__dirname, '../../uploads/guides');
fs.mkdirSync(DIR, { recursive: true });

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const unique = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
    cb(null, `guide_${unique}${ext}`);
  },
});

const uploadGuideImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, or WEBP images are allowed.'));
  },
}).single('image');

module.exports = uploadGuideImage;