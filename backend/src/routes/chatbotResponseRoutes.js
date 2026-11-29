const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const adminMiddleware = require('../middlewares/adminMiddleware');
const chatbotResponseController = require('../controllers/chatbotResponseController');

// Admin only.
router.use(authMiddleware, adminMiddleware);

router.get('/', chatbotResponseController.list);
router.post('/', chatbotResponseController.create);
router.put('/:id', chatbotResponseController.update);
router.delete('/:id', chatbotResponseController.remove);

module.exports = router;