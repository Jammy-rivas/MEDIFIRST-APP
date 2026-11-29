const express = require('express');
const router = express.Router();
const groqChatController = require('../controllers/groqChatController');

router.post('/chat', groqChatController.chat);

module.exports = router;