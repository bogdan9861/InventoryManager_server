// middleware/validation.js
const { body, param, query, validationResult } = require("express-validator");

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

const deviceValidation = {
  create: [
    body("sku").notEmpty().withMessage("SKU is required"),
    body("name").notEmpty().withMessage("Name is required"),
    body("serialNumber").notEmpty().withMessage("Serial number is required"),
    body("category").notEmpty().withMessage("Category is required"),
    body("price").optional().isDecimal().withMessage("Price must be a decimal"),
  ],
  update: [param("id").notEmpty().withMessage("Device ID is required")],
};

const transactionValidation = {
  checkout: [
    body("deviceId").notEmpty().withMessage("Device ID is required"),
    body("userId").notEmpty().withMessage("User ID is required"),
    body("plannedReturnDate")
      .optional()
      .isISO8601()
      .withMessage("Invalid date format"),
  ],
  checkin: [
    body("transactionId").notEmpty().withMessage("Transaction ID is required"),
  ],
};

module.exports = { validate, deviceValidation, transactionValidation };
