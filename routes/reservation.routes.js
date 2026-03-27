// routes/reservation.routes.js
const express = require("express");
const router = express.Router();
const reservationController = require("../controllers/reservation.controller");
const { auth } = require("../middleware/auth");
const { roleCheck } = require("../middleware/roleCheck");

router.post("/", auth, reservationController.createReservation);
router.get("/my", auth, reservationController.getUserReservations);
router.patch(
  "/:id/confirm",
  auth,
  roleCheck("admin"),
  reservationController.confirmReservation
);

module.exports = router;
