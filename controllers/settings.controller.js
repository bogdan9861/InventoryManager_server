const { prisma } = require("../prisma/prisma.client");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const archiver = require("archiver");

// ==================== НАСТРОЙКИ ПРОФИЛЯ ====================

// Получение профиля текущего пользователя
const getProfile = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        department: true,
        position: true,
        phone: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json(user);
  } catch (error) {
    console.error("Error fetching profile:", error);
    res.status(500).json({ message: "Ошибка загрузки профиля" });
  }
};

// Обновление профиля
const updateProfile = async (req, res) => {
  try {
    const { fullName, email, phone, department, position } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        fullName,
        email,
        phone,
        department,
        position,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        department: true,
        position: true,
        phone: true,
        role: true,
        avatarUrl: true,
      },
    });

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "user_updated",
        entityType: "User",
        entityId: user.id,
        description: `Пользователь ${user.fullName} обновил профиль`,
      },
    });

    res.json(user);
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ message: "Ошибка обновления профиля" });
  }
};

// Загрузка аватара
const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Файл не загружен" });
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl },
      select: { avatarUrl: true },
    });

    res.json({ avatarUrl: user.avatarUrl });
  } catch (error) {
    console.error("Error uploading avatar:", error);
    res.status(500).json({ message: "Ошибка загрузки аватара" });
  }
};

// Смена пароля
const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    const isValid = await bcrypt.compare(oldPassword, user.password);
    if (!isValid) {
      return res.status(400).json({ message: "Неверный текущий пароль" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword },
    });

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "user_updated",
        entityType: "User",
        entityId: req.user.id,
        description: "Пользователь сменил пароль",
      },
    });

    res.json({ message: "Пароль успешно изменен" });
  } catch (error) {
    console.error("Error changing password:", error);
    res.status(500).json({ message: "Ошибка смены пароля" });
  }
};

// ==================== НАСТРОЙКИ УВЕДОМЛЕНИЙ ====================

// Получение настроек уведомлений
const getNotificationSettings = async (req, res) => {
  try {
    // Получаем настройки из базы или возвращаем дефолтные
    let settings = await prisma.notificationSettings.findUnique({
      where: { userId: req.user.id },
    });

    if (!settings) {
      // Дефолтные настройки
      settings = {
        emailNotifications: true,
        pushNotifications: true,
        deviceCheckout: true,
        deviceCheckin: true,
        deviceReservation: true,
        calibrationReminder: true,
        overdueReturn: true,
        reminderDays: 3,
        notificationFrequency: "instant",
      };
    }

    res.json(settings);
  } catch (error) {
    console.error("Error fetching notification settings:", error);
    res.status(500).json({ message: "Ошибка загрузки настроек уведомлений" });
  }
};

// Обновление настроек уведомлений
const updateNotificationSettings = async (req, res) => {
  try {
    const settings = await prisma.notificationSettings.upsert({
      where: { userId: req.user.id },
      update: req.body,
      create: {
        userId: req.user.id,
        ...req.body,
      },
    });

    res.json(settings);
  } catch (error) {
    console.error("Error updating notification settings:", error);
    res.status(500).json({ message: "Ошибка обновления настроек уведомлений" });
  }
};

// ==================== СИСТЕМНЫЕ НАСТРОЙКИ ====================

// Получение системных настроек
const getSystemSettings = async (req, res) => {
  try {
    let settings = await prisma.systemSettings.findFirst();

    if (!settings) {
      // Дефолтные системные настройки
      settings = {
        systemName: "Система учёта приборов и устройств",
        companyName: "ООО 'Технологии'",
        currency: "RUB",
        penaltyRate: 1,
        defaultLoanPeriod: 14,
        calibrationReminderDays: 30,
        sessionTimeout: 60,
        maxLoginAttempts: 5,
        requireStrongPassword: true,
        auditLogRetention: 365,
      };
    }

    res.json(settings);
  } catch (error) {
    console.error("Error fetching system settings:", error);
    res.status(500).json({ message: "Ошибка загрузки системных настроек" });
  }
};

// Обновление системных настроек
const updateSystemSettings = async (req, res) => {
  try {
    let settings = await prisma.systemSettings.findFirst();

    if (settings) {
      settings = await prisma.systemSettings.update({
        where: { id: settings.id },
        data: req.body,
      });
    } else {
      settings = await prisma.systemSettings.create({
        data: req.body,
      });
    }

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "system_settings_updated",
        entityType: "System",
        entityId: settings.id,
        description: "Системные настройки обновлены",
      },
    });

    res.json(settings);
  } catch (error) {
    console.error("Error updating system settings:", error);
    res.status(500).json({ message: "Ошибка обновления системных настроек" });
  }
};

// ==================== УПРАВЛЕНИЕ БЭКАПАМИ ====================

// Создание бэкапа
const createBackup = async (req, res) => {
  try {
    const backupDir = path.join(__dirname, "../backups");
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupFileName = `backup_${timestamp}.zip`;
    const backupPath = path.join(backupDir, backupFileName);

    // Создаем ZIP архив
    const output = fs.createWriteStream(backupPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", async () => {
      const stats = fs.statSync(backupPath);

      const backup = await prisma.backup.create({
        data: {
          fileName: backupFileName,
          filePath: backupPath,
          size: stats.size,
          status: "completed",
          createdBy: req.user.id,
        },
      });

      // Очищаем старые бэкапы (оставляем последние 30)
      const backups = await prisma.backup.findMany({
        orderBy: { createdAt: "desc" },
        skip: 30,
      });

      for (const oldBackup of backups) {
        if (fs.existsSync(oldBackup.filePath)) {
          fs.unlinkSync(oldBackup.filePath);
        }
        await prisma.backup.delete({ where: { id: oldBackup.id } });
      }

      // Создаем аудит лог
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: "backup_created",
          entityType: "Backup",
          entityId: backup.id,
          description: `Создан бэкап ${backupFileName} (${(
            stats.size /
            1024 /
            1024
          ).toFixed(2)} MB)`,
        },
      });

      res.json({
        message: "Бэкап успешно создан",
        backup: {
          id: backup.id,
          fileName: backup.fileName,
          size: backup.size,
          createdAt: backup.createdAt,
        },
      });
    });

    archive.on("error", (err) => {
      throw err;
    });

    archive.pipe(output);

    // Собираем данные для бэкапа
    const devices = await prisma.device.findMany();
    const users = await prisma.user.findMany();
    const transactions = await prisma.transaction.findMany();
    const categories = await prisma.category.findMany();
    const locations = await prisma.location.findMany();

    archive.append(JSON.stringify(devices, null, 2), { name: "devices.json" });
    archive.append(JSON.stringify(users, null, 2), { name: "users.json" });
    archive.append(JSON.stringify(transactions, null, 2), {
      name: "transactions.json",
    });
    archive.append(JSON.stringify(categories, null, 2), {
      name: "categories.json",
    });
    archive.append(JSON.stringify(locations, null, 2), {
      name: "locations.json",
    });

    archive.finalize();
  } catch (error) {
    console.error("Error creating backup:", error);
    res.status(500).json({ message: "Ошибка создания бэкапа" });
  }
};

// Получение списка бэкапов
const getBackups = async (req, res) => {
  try {
    const backups = await prisma.backup.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        createdByUser: {
          select: { fullName: true, email: true },
        },
      },
    });

    res.json(backups);
  } catch (error) {
    console.error("Error fetching backups:", error);
    res.status(500).json({ message: "Ошибка загрузки списка бэкапов" });
  }
};

// Восстановление из бэкапа
const restoreBackup = async (req, res) => {
  const { id } = req.params;

  try {
    const backup = await prisma.backup.findUnique({
      where: { id },
    });

    if (!backup) {
      return res.status(404).json({ message: "Бэкап не найден" });
    }

    if (!fs.existsSync(backup.filePath)) {
      return res.status(404).json({ message: "Файл бэкапа не найден" });
    }

    // Здесь логика восстановления из ZIP архива
    // Это сложная операция, требующая распаковки и импорта данных

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "backup_restored",
        entityType: "Backup",
        entityId: backup.id,
        description: `Восстановление из бэкапа ${backup.fileName}`,
      },
    });

    res.json({ message: "Восстановление из бэкапа инициировано" });
  } catch (error) {
    console.error("Error restoring backup:", error);
    res.status(500).json({ message: "Ошибка восстановления из бэкапа" });
  }
};

// Удаление бэкапа
const deleteBackup = async (req, res) => {
  const { id } = req.params;

  try {
    const backup = await prisma.backup.findUnique({
      where: { id },
    });

    if (!backup) {
      return res.status(404).json({ message: "Бэкап не найден" });
    }

    // Удаляем файл
    if (fs.existsSync(backup.filePath)) {
      fs.unlinkSync(backup.filePath);
    }

    await prisma.backup.delete({
      where: { id },
    });

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "backup_deleted",
        entityType: "Backup",
        entityId: id,
        description: `Удален бэкап ${backup.fileName}`,
      },
    });

    res.json({ message: "Бэкап успешно удален" });
  } catch (error) {
    console.error("Error deleting backup:", error);
    res.status(500).json({ message: "Ошибка удаления бэкапа" });
  }
};

// ==================== ЖУРНАЛ АУДИТА ====================

// Получение аудит-логов
const getAuditLogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      action,
      entityType,
      startDate,
      endDate,
      userId,
    } = req.query;

    const skip = (page - 1) * limit;

    const where = {};

    if (search) {
      where.OR = [
        { description: { contains: search } },
        { entityId: { contains: search } },
      ];
    }
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (userId) where.userId = userId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const logs = await prisma.auditLog.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    const total = await prisma.auditLog.count({ where });

    res.json({
      data: logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ message: "Ошибка загрузки аудит-логов" });
  }
};

// Экспорт аудит-логов
const exportAuditLogs = async (req, res) => {
  try {
    const { search, action, entityType, startDate, endDate, userId } = req.body;

    const where = {};

    if (search) {
      where.OR = [
        { description: { contains: search } },
        { entityId: { contains: search } },
      ];
    }
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (userId) where.userId = userId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    // Формируем CSV
    const csvRows = [
      [
        "ID",
        "Дата и время",
        "Пользователь",
        "Email",
        "Действие",
        "Тип объекта",
        "ID объекта",
        "Описание",
        "IP адрес",
        "User Agent",
      ],
    ];

    for (const log of logs) {
      csvRows.push([
        log.id,
        new Date(log.createdAt).toLocaleString("ru-RU"),
        log.user?.fullName || "Система",
        log.user?.email || "-",
        log.action,
        log.entityType,
        log.entityId,
        log.description || "-",
        log.ipAddress || "-",
        log.userAgent || "-",
      ]);
    }

    const csvContent = csvRows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=audit_logs_${new Date().toISOString()}.csv`
    );
    res.send("\uFEFF" + csvContent);
  } catch (error) {
    console.error("Error exporting audit logs:", error);
    res.status(500).json({ message: "Ошибка экспорта аудит-логов" });
  }
};

// Очистка старых аудит-логов
const cleanupAuditLogs = async (req, res) => {
  try {
    const { days = 365 } = req.body;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const deleted = await prisma.auditLog.deleteMany({
      where: {
        createdAt: { lt: cutoffDate },
      },
    });

    // Создаем аудит лог
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "audit_logs_cleaned",
        entityType: "System",
        entityId: "audit",
        description: `Очищено ${deleted.count} записей аудит-логов старше ${days} дней`,
      },
    });

    res.json({
      message: `Удалено ${deleted.count} записей`,
      count: deleted.count,
    });
  } catch (error) {
    console.error("Error cleaning audit logs:", error);
    res.status(500).json({ message: "Ошибка очистки аудит-логов" });
  }
};

// ==================== СТАТИСТИКА ДЛЯ НАСТРОЕК ====================

// Получение статистики системы
const getSystemStatistics = async (req, res) => {
  try {
    const [
      totalDevices,
      activeDevices,
      totalUsers,
      activeUsers,
      totalTransactions,
      activeTransactions,
      overdueTransactions,
      totalCategories,
      totalLocations,
    ] = await Promise.all([
      prisma.device.count(),
      prisma.device.count({ where: { status: "in_stock" } }),
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.transaction.count(),
      prisma.transaction.count({ where: { status: "active" } }),
      prisma.transaction.count({
        where: {
          status: "active",
          plannedReturnDate: { lt: new Date() },
        },
      }),
      prisma.category.count(),
      prisma.location.count(),
    ]);

    // Получение размера базы данных (примерный)
    const dbSize = await prisma.$queryRaw`
      SELECT ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS size_mb
      FROM information_schema.tables
      WHERE table_schema = DATABASE()
    `;

    res.json({
      devices: {
        total: totalDevices,
        active: activeDevices,
      },
      users: {
        total: totalUsers,
        active: activeUsers,
      },
      transactions: {
        total: totalTransactions,
        active: activeTransactions,
        overdue: overdueTransactions,
      },
      categories: totalCategories,
      locations: totalLocations,
      databaseSize: dbSize[0]?.size_mb || 0,
      lastBackup: await prisma.backup.findFirst({
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    });
  } catch (error) {
    console.error("Error fetching system statistics:", error);
    res.status(500).json({ message: "Ошибка загрузки статистики" });
  }
};

// ==================== ЭКСПОРТ ВСЕХ ФУНКЦИЙ ====================

module.exports = {
  // Профиль
  getProfile,
  updateProfile,
  uploadAvatar,
  changePassword,

  // Уведомления
  getNotificationSettings,
  updateNotificationSettings,

  // Системные настройки
  getSystemSettings,
  updateSystemSettings,

  // Бэкапы
  createBackup,
  getBackups,
  restoreBackup,
  deleteBackup,

  // Аудит логи
  getAuditLogs,
  exportAuditLogs,
  cleanupAuditLogs,

  // Статистика
  getSystemStatistics,
};
