// controllers/device.controller.js
const { prisma } = require("../prisma/prisma.client");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");

const getAllDevices = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      category,
      location,
      search,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (location) where.location = { contains: location };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { serialNumber: { contains: search } },
      ];
    }

    // Get devices with pagination
    const devices = await prisma.device.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { [sortBy]: sortOrder },
      include: {
        categoryRef: true,
        locationRef: true,
        transactions: {
          where: { status: "active" },
          take: 1,
          include: {
            user: {
              select: { fullName: true, email: true },
            },
          },
        },
      },
    });

    const total = await prisma.device.count({ where });

    res.json({
      data: devices,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching devices", error: error.message });
  }
};

const getDeviceById = async (req, res) => {
  try {
    const { id } = req.params;

    const device = await prisma.device.findUnique({
      where: { id },
      include: {
        categoryRef: true,
        locationRef: true,
        transactions: {
          orderBy: { issuedAt: "desc" },
          take: 10,
          include: {
            user: {
              select: { fullName: true, email: true, department: true },
            },
            issuedBy: {
              select: { fullName: true },
            },
          },
        },
        maintenanceLogs: {
          orderBy: { date: "desc" },
        },
        attachments: true,
      },
    });

    if (!device) {
      return res.status(404).json({ message: "Device not found" });
    }

    res.json(device);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching device", error: error.message });
  }
};

const createDevice = async (req, res) => {
  try {
    const deviceData = req.body;

    // Generate QR code
    const qrData = `${process.env.FRONTEND_URL}/scan/${
      deviceData.sku || deviceData.serialNumber
    }`;
    const qrCodeUrl = `/uploads/qr/${Date.now()}_${deviceData.sku}.png`;
    const qrPath = path.join(__dirname, "..", "public", qrCodeUrl);

    // Ensure directory exists
    const dir = path.dirname(qrPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    await QRCode.toFile(qrPath, qrData);

    // Create device
    const device = await prisma.device.create({
      data: {
        ...deviceData,
        qrCodeUrl,
        qrCodeData: qrData,
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "device_created",
        entityType: "Device",
        entityId: device.id,
        newValue: device,
        description: `Device ${device.name} (${device.sku}) created`,
      },
    });

    res.status(201).json(device);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error creating device", error: error.message });
  }
};

const updateDevice = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Get old device data for audit
    const oldDevice = await prisma.device.findUnique({
      where: { id },
    });

    if (!oldDevice) {
      return res.status(404).json({ message: "Device not found" });
    }

    const device = await prisma.device.update({
      where: { id },
      data: updateData,
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "device_updated",
        entityType: "Device",
        entityId: device.id,
        oldValue: oldDevice,
        newValue: device,
        description: `Device ${device.name} updated`,
      },
    });

    res.json(device);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating device", error: error.message });
  }
};

const deleteDevice = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if device has active transactions
    const activeTransaction = await prisma.transaction.findFirst({
      where: {
        deviceId: id,
        status: "active",
      },
    });

    if (activeTransaction) {
      return res.status(400).json({
        message: "Cannot delete device with active transaction",
      });
    }

    const device = await prisma.device.delete({
      where: { id },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "device_deleted",
        entityType: "Device",
        entityId: id,
        oldValue: device,
        description: `Device ${device.name} (${device.sku}) deleted`,
      },
    });

    res.json({ message: "Device deleted successfully", device });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error deleting device", error: error.message });
  }
};

const updateDeviceLocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { location, locationId } = req.body;

    const oldDevice = await prisma.device.findUnique({
      where: { id },
    });

    const device = await prisma.device.update({
      where: { id },
      data: { location, locationId },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "location_changed",
        entityType: "Device",
        entityId: device.id,
        oldValue: { location: oldDevice.location },
        newValue: { location: device.location },
        description: `Device ${device.name} moved from ${oldDevice.location} to ${device.location}`,
      },
    });

    res.json(device);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating location", error: error.message });
  }
};

const updateDeviceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const oldDevice = await prisma.device.findUnique({
      where: { id },
    });

    const device = await prisma.device.update({
      where: { id },
      data: { status },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "status_changed",
        entityType: "Device",
        entityId: device.id,
        oldValue: { status: oldDevice.status },
        newValue: { status: device.status },
        description: `Device ${device.name} status changed from ${oldDevice.status} to ${device.status}`,
      },
    });

    res.json(device);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating status", error: error.message });
  }
};

const getDeviceQRCode = async (req, res) => {
  try {
    const { id } = req.params;

    const device = await prisma.device.findUnique({
      where: { id },
      select: { qrCodeData: true, qrCodeUrl: true, name: true, sku: true },
    });

    if (!device) {
      return res.status(404).json({ message: "Device not found" });
    }

    // Generate QR code on the fly
    const qrBuffer = await QRCode.toBuffer(device.qrCodeData);

    res.setHeader("Content-Type", "image/png");
    res.send(qrBuffer);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error generating QR code", error: error.message });
  }
};

module.exports = {
  getAllDevices,
  getDeviceById,
  createDevice,
  updateDevice,
  deleteDevice,
  updateDeviceLocation,
  updateDeviceStatus,
  getDeviceQRCode,
};
