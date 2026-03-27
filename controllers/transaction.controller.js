// controllers/transaction.controller.js
const { prisma } = require("../prisma/prisma.client");
const { createNotification } = require("./notification.controller");

const getAllTransactions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      userId,
      deviceId,
      startDate,
      endDate,
    } = req.query;

    const skip = (page - 1) * limit;

    const where = {};
    if (status) where.status = status;
    if (userId) where.userId = userId;
    if (deviceId) where.deviceId = deviceId;
    if (startDate || endDate) {
      where.issuedAt = {};
      if (startDate) where.issuedAt.gte = new Date(startDate);
      if (endDate) where.issuedAt.lte = new Date(endDate);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { issuedAt: "desc" },
      include: {
        device: {
          select: { name: true, sku: true, serialNumber: true },
        },
        user: {
          select: { fullName: true, email: true, department: true },
        },
        issuedBy: {
          select: { fullName: true },
        },
        returnedBy: {
          select: { fullName: true },
        },
      },
    });

    const total = await prisma.transaction.count({ where });

    res.json({
      data: transactions,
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
      .json({ message: "Error fetching transactions", error: error.message });
  }
};

const checkoutDevice = async (req, res) => {
  try {
    const { deviceId, userId, plannedReturnDate, purpose, conditionOut } =
      req.body;

    // Start transaction с увеличенным таймаутом
    const result = await prisma.$transaction(
      async (prisma) => {
        // 1. Проверяем, что прибор доступен
        const device = await prisma.device.findUnique({
          where: { id: deviceId },
        });

        if (!device) {
          throw new Error("Device not found");
        }

        if (device.status !== "in_stock") {
          throw new Error(
            `Device is not available. Current status: ${device.status}`
          );
        }

        // 2. Проверяем, что пользователь существует и активен
        const user = await prisma.user.findUnique({
          where: { id: userId },
        });

        if (!user || !user.isActive) {
          throw new Error("User not found or inactive");
        }

        // 3. Проверяем, нет ли у пользователя просроченных транзакций
        const overdueCount = await prisma.transaction.count({
          where: {
            userId,
            status: "active",
            plannedReturnDate: { lt: new Date() },
          },
        });

        if (overdueCount > 0) {
          throw new Error(
            "User has overdue devices. Please return them first."
          );
        }

        // 4. Создаем транзакцию выдачи
        const transaction = await prisma.transaction.create({
          data: {
            deviceId,
            userId,
            issuedById: req.user.id,
            plannedReturnDate: plannedReturnDate
              ? new Date(plannedReturnDate)
              : null,
            purpose,
            conditionOut,
            status: "active",
          },
          include: {
            device: true,
            user: true,
          },
        });

        // 5. Обновляем статус устройства
        await prisma.device.update({
          where: { id: deviceId },
          data: { status: "issued" },
        });

        // 6. Создаем аудит лог
        await prisma.auditLog.create({
          data: {
            userId: req.user.id,
            action: "checked_out",
            entityType: "Transaction",
            entityId: transaction.id,
            description: `Device ${device.name} checked out to ${user.fullName}`,
            newValue: transaction,
          },
        });

        // 7. Создаем уведомление для пользователя

        await prisma.notification.create({
          data: {
            userId,
            type: "device_checked_out",
            title: "Device Checked Out",
            message: `You have checked out ${device.name}. Please return by ${
              plannedReturnDate || "as soon as possible"
            }.`,
            link: `/transactions/${transaction.id}`,
          },
        });

        return transaction;
      },
      {
        timeout: 10000,
        maxWait: 10000,
      }
    );

    res.status(201).json(result);
  } catch (error) {
    console.error("Checkout error:", error);
    res.status(500).json({
      message: error.message || "Error checking out device",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

const checkinDevice = async (req, res) => {
  try {
    const { transactionId, conditionIn, notes } = req.body;

    const result = await prisma.$transaction(
      async (prisma) => {
        // Get transaction
        const transaction = await prisma.transaction.findUnique({
          where: { id: transactionId },
          include: {
            device: true,
            user: true,
          },
        });

        if (!transaction) {
          throw new Error("Transaction not found");
        }

        if (transaction.status !== "active") {
          throw new Error("Transaction is already closed");
        }

        // Calculate overdue days
        let overdueDays = 0;
        let penaltyAmount = 0;

        if (
          transaction.plannedReturnDate &&
          transaction.plannedReturnDate < new Date()
        ) {
          overdueDays = Math.floor(
            (new Date() - transaction.plannedReturnDate) / (1000 * 60 * 60 * 24)
          );
          penaltyAmount = overdueDays * (transaction.device.price * 0.01); // 1% per day
        }

        // Update transaction
        const updatedTransaction = await prisma.transaction.update({
          where: { id: transactionId },
          data: {
            actualReturnDate: new Date(),
            returnedById: req.user.id,
            conditionIn,
            notes,
            status: "closed",
            overdueDays,
            penaltyAmount,
          },
        });

        // Update device status
        await prisma.device.update({
          where: { id: transaction.deviceId },
          data: { status: "in_stock" },
        });

        // Create audit log
        await prisma.auditLog.create({
          data: {
            userId: req.user.id,
            action: "checked_in",
            entityType: "Transaction",
            entityId: transaction.id,
            description: `Device ${transaction.device.name} returned by ${transaction.user.fullName}`,
            newValue: updatedTransaction,
          },
        });

        // Create notification
        await prisma.notification.create({
          data: {
            userId: transaction.userId,
            type: "device_checked_in",
            title: "Device Checked In",
            message: `${transaction.device.name} has been returned successfully.`,
            link: `/transactions/${transaction.id}`,
          },
        });

        return updatedTransaction;
      },
      {
        timeout: 10000,
        maxWait: 10000,
      }
    );

    res.json(result);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: error.message || "Error checking in device" });
  }
};

const getTransactionById = async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: {
        device: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            department: true,
            phone: true,
          },
        },
        issuedBy: {
          select: { id: true, fullName: true },
        },
        returnedBy: {
          select: { id: true, fullName: true },
        },
      },
    });

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    res.json(transaction);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching transaction", error: error.message });
  }
};

const getUserActiveTransactions = async (req, res) => {
  try {
    const { userId } = req.params;

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        status: "active",
      },
      include: {
        device: true,
      },
      orderBy: { plannedReturnDate: "asc" },
    });

    res.json(transactions);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Error fetching active transactions",
      error: error.message,
    });
  }
};

const extendReturnDate = async (req, res) => {
  try {
    const { id } = req.params;
    const { newReturnDate, reason } = req.body;

    const transaction = await prisma.transaction.update({
      where: { id },
      data: {
        plannedReturnDate: new Date(newReturnDate),
        notes: reason,
      },
      include: {
        device: true,
        user: true,
      },
    });

    // Create notification
    await prisma.notification.create({
      data: {
        userId: transaction.userId,
        type: "return_date_extended",
        title: "Return Date Extended",
        message: `Return date for ${transaction.device.name} has been extended to ${newReturnDate}`,
        link: `/transactions/${transaction.id}`,
      },
    });

    res.json(transaction);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error extending return date", error: error.message });
  }
};

module.exports = {
  getAllTransactions,
  checkoutDevice,
  checkinDevice,
  getTransactionById,
  getUserActiveTransactions,
  extendReturnDate,
};
