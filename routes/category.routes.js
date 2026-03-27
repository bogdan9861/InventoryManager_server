// routes/category.routes.js
const express = require("express");
const router = express.Router();
const categoryController = require("../controllers/category.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

router.get("/", auth, categoryController.getAllCategories);
router.post("/", auth, roleCheck("admin"), categoryController.createCategory);
router.put("/:id", auth, roleCheck("admin"), categoryController.updateCategory);
router.delete(
  "/:id",
  auth,
  roleCheck("admin"),
  categoryController.deleteCategory
);

module.exports = router;
