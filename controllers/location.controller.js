// controllers/location.controller.js
const { prisma } = require("../prisma/prisma.client");

const getAllLocations = async (req, res) => {
  try {
    const locations = await prisma.location.findMany({
      include: {
        children: true,
        _count: {
          select: { devices: true },
        },
      },
      where: {
        parentId: null, // Get root locations
      },
    });

    res.json(locations);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching locations", error: error.message });
  }
};

const createLocation = async (req, res) => {
  try {
    const location = await prisma.location.create({
      data: req.body,
    });

    res.status(201).json(location);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error creating location", error: error.message });
  }
};

const updateLocation = async (req, res) => {
  try {
    const { id } = req.params;
    const location = await prisma.location.update({
      where: { id },
      data: req.body,
    });

    res.json(location);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating location", error: error.message });
  }
};

const getLocationDevices = async (req, res) => {
  try {
    const { id } = req.params;

    const devices = await prisma.device.findMany({
      where: { locationId: id },
      include: {
        transactions: {
          where: { status: "active" },
          take: 1,
        },
      },
    });

    res.json(devices);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({
        message: "Error fetching location devices",
        error: error.message,
      });
  }
};

module.exports = {
  getAllLocations,
  createLocation,
  updateLocation,
  getLocationDevices,
};
