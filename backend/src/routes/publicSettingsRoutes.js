const express = require('express');
const router = express.Router();
const publicSettingsController = require('../controllers/publicSettingsController');

router.get('/public', publicSettingsController.getPublicSettings);

module.exports = router;