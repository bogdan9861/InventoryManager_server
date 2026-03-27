// controllers/reservation.controller.js
const { prisma } = require("../prisma/prisma.client");

const createReservation = async (req, res) => {
  try {
    const { deviceId, startDate, endDate, purpose } = req.body;

    // Check if device is available
    const device = await prisma.device.findUnique({
      where: { id: deviceId },
    });

    if (!device || device.status !== "in_stock") {
      return res
        .status(400)
        .json({ message: "Device is not available for reservation" });
    }

    // Check for overlapping reservations
    const overlapping = await prisma.reservation.findFirst({
      where: {
        deviceId,
        status: { in: ["pending", "confirmed"] },
        OR: [
          {
            AND: [
              { startDate: { lte: new Date(endDate) } },
              { endDate: { gte: new Date(startDate) } },
            ],
          },
        ],
      },
    });

    if (overlapping) {
      return res
        .status(400)
        .json({ message: "Device is already reserved for this period" });
    }

    const reservation = await prisma.reservation.create({
      data: {
        deviceId,
        userId: req.user.id,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        purpose,
        status: "pending",
      },
      include: {
        device: true,
        user: {
          select: { fullName: true, email: true },
        },
      },
    });

    // Create notification for admin
    const admins = await prisma.user.findMany({
      where: { role: "admin" },
      select: { id: true },
    });

    await prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: "reservation_request",
        title: "New Reservation Request",
        message: `${req.user.fullName} requested to reserve ${device.name} from ${startDate} to ${endDate}`,
        link: `/reservations/${reservation.id}`,
        metadata: { reservationId: reservation.id },
      })),
    });

    res.status(201).json(reservation);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error creating reservation", error: error.message });
  }
};

const confirmReservation = async (req, res) => {
  try {
    const { id } = req.params;

    const reservation = await prisma.reservation.update({
      where: { id },
      data: { status: "confirmed" },
      include: {
        device: true,
        user: true,
      },
    });

    // Notify user
    await prisma.notification.create({
      data: {
        userId: reservation.userId,
        type: "reservation_confirmed",
        title: "Reservation Confirmed",
        message: `Your reservation for ${reservation.device.name} has been confirmed`,
        link: `/reservations/${reservation.id}`,
      },
    });

    res.json(reservation);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error confirming reservation", error: error.message });
  }
};

const getUserReservations = async (req, res) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: { userId: req.user.id },
      include: {
        device: true,
      },
      orderBy: { startDate: "desc" },
    });

    res.json(reservations);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching reservations", error: error.message });
  }
};

module.exports = {
  createReservation,
  confirmReservation,
  getUserReservations,
};
