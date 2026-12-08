const express = require('express');
const { getOverview } = require('../controllers/adminController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

// Only admins can view system-wide aggregation overview
router.get('/overview', authGuard, authorize('admin'), getOverview);

module.exports = router;
