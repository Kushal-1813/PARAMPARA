const express = require('express');
const { listActivities } = require('../controllers/activityController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(requireAuth);

router.get('/', listActivities);

module.exports = router;
