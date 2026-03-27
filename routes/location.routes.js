// routes/location.routes.js
const express = require("express");
const router = express.Router();
const locationController = require("../controllers/location.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

router.get("/", auth, locationController.getAllLocations);
router.get("/:id/devices", auth, locationController.getLocationDevices);
router.post("/", auth, roleCheck("admin"), locationController.createLocation);
router.put("/:id", auth, roleCheck("admin"), locationController.updateLocation);

module.exports = router;
