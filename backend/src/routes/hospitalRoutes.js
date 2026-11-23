const express = require('express');
const router = express.Router();
const hospitalController = require('../controllers/hospitalController');
const authMiddleware = require('../middlewares/authMiddleware');
const adminMiddleware = require('../middlewares/adminMiddleware');

// Public: guests and signed-in users
router.get('/', hospitalController.getHospitals);
router.get('/nearby', hospitalController.getNearbyHospitals);

// Admin-only management
router.get('/admin', authMiddleware, adminMiddleware, hospitalController.getAllHospitals);
router.post('/admin', authMiddleware, adminMiddleware, hospitalController.createHospital);
router.put('/admin/:id', authMiddleware, adminMiddleware, hospitalController.updateHospital);
router.delete('/admin/:id', authMiddleware, adminMiddleware, hospitalController.deleteHospital);

module.exports = router;