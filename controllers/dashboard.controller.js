// controllers/dashboard.controller.js
const { prisma } = require("../prisma/prisma.client");

const getDashboardStats = async (req, res) => {
  try {
    const [totalDevices, activeTransactions, overdueTransactions, activeUsers] =
      await Promise.all([
        prisma.device.count(),
        prisma.transaction.count({ where: { status: "active" } }),
        prisma.transaction.count({
          where: {
            status: "active",
            plannedReturnDate: { lt: new Date() },
          },
        }),
        prisma.user.count({ where: { isActive: true } }),
      ]);

    res.json({
      totalDevices,
      activeTransactions,
      overdueTransactions,
      activeUsers,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching dashboard stats" });
  }
};

const getPopularDevices = async (req, res) => {
  try {
    const { limit = 5 } = req.query;

    const popularDevices = await prisma.transaction.groupBy({
      by: ["deviceId"],
      _count: {
        deviceId: true,
      },
      orderBy: {
        _count: {
          deviceId: "desc",
        },
      },
      take: parseInt(limit),
    });

    const devices = await Promise.all(
      popularDevices.map(async (item) => {
        const device = await prisma.device.findUnique({
          where: { id: item.deviceId },
          select: { id: true, name: true, sku: true },
        });
        return {
          ...device,
          count: item._count.deviceId,
        };
      })
    );

    res.json(devices);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching popular devices" });
  }
};

const getExpiringCalibration = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const today = new Date();
    const futureDate = new Date();
    futureDate.setDate(today.getDate() + parseInt(days));

    const devices = await prisma.device.findMany({
      where: {
        calibrationDue: {
          gte: today,
          lte: futureDate,
        },
        status: "in_stock",
      },
      select: {
        id: true,
        name: true,
        sku: true,
        calibrationDue: true,
      },
    });

    const devicesWithProgress = devices.map((device) => {
      const daysLeft = Math.ceil(
        (new Date(device.calibrationDue) - today) / (1000 * 60 * 60 * 24)
      );
      const progress = (daysLeft / parseInt(days)) * 100;

      return {
        ...device,
        daysLeft,
        calibrationProgress: Math.min(100, Math.max(0, progress)),
      };
    });

    res.json(devicesWithProgress);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching expiring calibration" });
  }
};

const getCategoryStats = async (req, res) => {
  try {
    const stats = await prisma.device.groupBy({
      by: ["category"],
      _count: {
        category: true,
      },
    });

    const result = stats.map((stat) => ({
      category: stat.category,
      count: stat._count.category,
    }));

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching category stats" });
  }
};

const getMonthlyStats = async (req, res) => {
  try {
    const { year, month } = req.query;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        issuedAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        issuedAt: true,
      },
    });

    // Группировка по дням
    const daysInMonth = endDate.getDate();
    const dailyStats = Array(daysInMonth).fill(0);

    transactions.forEach((transaction) => {
      const day = new Date(transaction.issuedAt).getDate();
      dailyStats[day - 1]++;
    });

    const result = dailyStats.map((count, index) => ({
      date: `${index + 1}.${month}`,
      count,
    }));

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching monthly stats" });
  }
};

module.exports = {
  getDashboardStats,
  getPopularDevices,
  getExpiringCalibration,
  getCategoryStats,
  getMonthlyStats,
};
