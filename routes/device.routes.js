// routes/device.routes.js
const express = require("express");
const router = express.Router();
const deviceController = require("../controllers/device.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");
const { validate, deviceValidation } = require("../middleware/validation");

// Public routes (with auth)
router.get("/", auth, deviceController.getAllDevices);
router.get("/:id", auth, deviceController.getDeviceById);
router.get("/:id/qrcode", auth, deviceController.getDeviceQRCode);

// Protected routes (admin/storekeeper only)
router.post(
  "/",
  auth,
  roleCheck("admin", "storekeeper"),
  deviceValidation.create,
  validate,
  deviceController.createDevice
);

router.put(
  "/:id",
  auth,
  roleCheck("admin", "storekeeper"),
  deviceValidation.update,
  validate,
  deviceController.updateDevice
);

router.delete("/:id", auth, roleCheck("admin"), deviceController.deleteDevice);

router.patch(
  "/:id/location",
  auth,
  roleCheck("admin", "storekeeper"),
  deviceController.updateDeviceLocation
);

router.patch(
  "/:id/status",
  auth,
  roleCheck("admin", "storekeeper"),
  deviceController.updateDeviceStatus
);

module.exports = router;
