const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const settingsController = require("../controllers/settings.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

// Настройка multer для загрузки аватаров
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../public/uploads/avatars"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      `avatar-${req.user.id}-${uniqueSuffix}${path.extname(file.originalname)}`
    );
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase()
    );
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error("Только изображения!"));
  },
});

// ==================== ПРОФИЛЬ ====================
router.get("/profile", auth, settingsController.getProfile);
router.put("/profile", auth, settingsController.updateProfile);
router.post(
  "/avatar",
  auth,
  upload.single("avatar"),
  settingsController.uploadAvatar
);
router.post("/change-password", auth, settingsController.changePassword);

// ==================== НАСТРОЙКИ УВЕДОМЛЕНИЙ ====================
router.get("/notifications", auth, settingsController.getNotificationSettings);
router.put(
  "/notifications",
  auth,
  settingsController.updateNotificationSettings
);

// ==================== СИСТЕМНЫЕ НАСТРОЙКИ ====================
router.get(
  "/system",
  auth,
  roleCheck("admin"),
  settingsController.getSystemSettings
);
router.put(
  "/system",
  auth,
  roleCheck("admin"),
  settingsController.updateSystemSettings
);

// ==================== БЭКАПЫ ====================
router.post(
  "/backup",
  auth,
  roleCheck("admin"),
  settingsController.createBackup
);
router.get("/backups", auth, roleCheck("admin"), settingsController.getBackups);
router.post(
  "/backup/:id/restore",
  auth,
  roleCheck("admin"),
  settingsController.restoreBackup
);
router.delete(
  "/backup/:id",
  auth,
  roleCheck("admin"),
  settingsController.deleteBackup
);

// ==================== АУДИТ ЛОГИ ====================
router.get(
  "/audit-logs",
  auth,
  roleCheck("admin"),
  settingsController.getAuditLogs
);
router.post(
  "/audit-logs/export",
  auth,
  roleCheck("admin"),
  settingsController.exportAuditLogs
);
router.delete(
  "/audit-logs/cleanup",
  auth,
  roleCheck("admin"),
  settingsController.cleanupAuditLogs
);

// ==================== СТАТИСТИКА ====================
router.get(
  "/statistics",
  auth,
  roleCheck("admin"),
  settingsController.getSystemStatistics
);

module.exports = router;
