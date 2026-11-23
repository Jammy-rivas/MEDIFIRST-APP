const express = require('express');
const router  = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const { logCall, getCallHistory, clearCallHistory } = require('../controllers/callLogController');

// All call-log routes require a logged-in user (JWT).
router.use(authMiddleware);

router.post('/',   logCall);
router.get('/',    getCallHistory);
router.delete('/', clearCallHistory);

module.exports = router;