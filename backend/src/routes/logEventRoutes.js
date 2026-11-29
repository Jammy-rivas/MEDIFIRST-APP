const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const logEventController = require('../controllers/logEventController');

router.post('/event', authMiddleware, logEventController.recordEvent);

module.exports = router;