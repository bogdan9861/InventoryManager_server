const express = require("express");
const router = express.Router();
const {
  getCategoryStats,
  getDashboardStats,
  getExpiringCalibration,
  getMonthlyStats,
  getPopularDevices,
} = require("../controllers/dashboard.controller");
const { auth } = require("../middleware/auth");

router.get("/stats", auth, getDashboardStats);
router.get("/popular-devices", auth, getPopularDevices);
router.get("/expiring-calibration", auth, getExpiringCalibration);
router.get("/category-stats", auth, getCategoryStats);
router.get("/monthly-stats", auth, getMonthlyStats);

module.exports = router;
