// routes/user.routes.js
const express = require("express");
const router = express.Router();
const userController = require("../controllers/user.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

router.get("/", auth, roleCheck("admin"), userController.getAllUsers);

router.get("/:id", auth, userController.getUserById);

router.get("/:id/statistics", auth, userController.getUserStatistics);

router.put("/:id", auth, roleCheck("admin"), userController.updateUser);

router.delete("/:id", auth, roleCheck("admin"), userController.deleteUser);

router.patch(
  "/:id/status",
  auth,
  roleCheck("admin"),
  userController.toggleUserStatus
);

router.post("/:id/change-password", auth, userController.changePassword);

module.exports = router;
