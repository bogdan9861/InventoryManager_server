// routes/transaction.routes.js
const express = require("express");
const router = express.Router();
const transactionController = require("../controllers/transaction.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

router.get(
  "/",
  auth,
  roleCheck("admin", "storekeeper"),
  transactionController.getAllTransactions
);

router.get("/:id", auth, transactionController.getTransactionById);

router.get(
  "/user/:userId/active",
  auth,
  transactionController.getUserActiveTransactions
);

router.post(
  "/checkout",
  auth,
  roleCheck("admin", "storekeeper"),
  transactionController.checkoutDevice
);

router.post(
  "/checkin",
  auth,
  roleCheck("admin", "storekeeper"),
  transactionController.checkinDevice
);

router.patch(
  "/:id/extend",
  auth,
  roleCheck("admin", "storekeeper"),
  transactionController.extendReturnDate
);

module.exports = router;
