// controllers/user.controller.js
const { prisma } = require("../prisma/prisma.client");
const bcrypt = require("bcryptjs");

const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, role, department, search } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (role) where.role = role;
    if (department) where.department = department;
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      skip,
      take: parseInt(limit),
      select: {
        id: true,
        email: true,
        fullName: true,
        department: true,
        position: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            issuedDevices: {
              where: { status: "active" },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const total = await prisma.user.count({ where });

    res.json({
      data: users,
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
      .json({ message: "Error fetching users", error: error.message });
  }
};

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        department: true,
        position: true,
        phone: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
        issuedDevices: {
          where: { status: "active" },
          include: {
            device: true,
          },
        },
        transactions: {
          orderBy: { issuedAt: "desc" },
          take: 10,
          include: {
            device: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching user", error: error.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Remove password from update if present
    if (updateData.password) {
      updateData.password = await bcrypt.hash(updateData.password, 10);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        fullName: true,
        department: true,
        position: true,
        phone: true,
        role: true,
        isActive: true,
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "user_updated",
        entityType: "User",
        entityId: user.id,
        description: `User ${user.fullName} updated`,
      },
    });

    res.json(user);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating user", error: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if user has active transactions
    const activeTransactions = await prisma.transaction.count({
      where: {
        userId: id,
        status: "active",
      },
    });

    if (activeTransactions > 0) {
      return res.status(400).json({
        message: "Cannot delete user with active transactions",
      });
    }

    const user = await prisma.user.delete({
      where: { id },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "user_deleted",
        entityType: "User",
        entityId: id,
        description: `User ${user.fullName} deleted`,
      },
    });

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error deleting user", error: error.message });
  }
};

const getUserStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    const [activeDevices, totalTransactions, overdueTransactions] =
      await Promise.all([
        prisma.transaction.count({
          where: {
            userId: id,
            status: "active",
          },
        }),
        prisma.transaction.count({
          where: { userId: id },
        }),
        prisma.transaction.count({
          where: {
            userId: id,
            status: "active",
            plannedReturnDate: { lt: new Date() },
          },
        }),
      ]);

    res.json({
      activeDevices,
      totalTransactions,
      overdueTransactions,
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching statistics", error: error.message });
  }
};

// controllers/user.controller.js
const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: {
        id: true,
        fullName: true,
        isActive: true,
      },
    });

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error toggling user status" });
  }
};

const changePassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { oldPassword, newPassword } = req.body;

    const user = await prisma.user.findUnique({
      where: { id },
    });

    const isValid = await bcrypt.compare(oldPassword, user.password);
    if (!isValid) {
      return res.status(400).json({ message: "Invalid old password" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
    });

    res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error changing password" });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  getUserStatistics,
  toggleUserStatus,
  changePassword,
};
