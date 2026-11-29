const express = require('express');
const router = express.Router();
const firstAidController = require('../controllers/firstAidController');
const uploadController = require('../controllers/firstAidUploadController');
const uploadGuideImage = require('../middlewares/uploadGuideImage');
const authMiddleware = require('../middlewares/authMiddleware');
const adminMiddleware = require('../middlewares/adminMiddleware');
const guideViewController = require('../controllers/guideViewController');

// Public reads
router.post('/view', guideViewController.recordView);
router.get('/', firstAidController.getAllGuides);
router.get('/category/:category', firstAidController.getByCategory);
router.get('/:id', firstAidController.getGuideById);

// Admin-only guide management
router.post('/upload', authMiddleware, adminMiddleware, (req, res, next) => {
  uploadGuideImage(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be 5 MB or smaller.'
        : err.message;
      return res.status(400).json({ success: false, message });
    }
    next();
  });
}, uploadController.uploadGuideImage);

router.post('/', authMiddleware, adminMiddleware, firstAidController.createGuide);
router.put('/:id', authMiddleware, adminMiddleware, firstAidController.updateGuide);
router.delete('/:id', authMiddleware, adminMiddleware, firstAidController.deleteGuide);

module.exports = router;