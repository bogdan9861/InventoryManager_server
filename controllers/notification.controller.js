const { prisma } = require("../prisma/prisma.client");

// ==================== ПОЛУЧЕНИЕ УВЕДОМЛЕНИЙ ====================

/**
 * Получение списка уведомлений пользователя с пагинацией и фильтрацией
 */
const getNotifications = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      isRead,

      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const skip = (page - 1) * limit;

    const where = { userId: req.user.id };

    if (type) where.type = type;
    if (isRead !== undefined) where.isRead = isRead === "true";

    const notifications = await prisma.notification.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { [sortBy]: sortOrder },
    });

    const total = await prisma.notification.count({ where });

    res.json({
      data: notifications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res
      .status(500)
      .json({ message: "Ошибка загрузки уведомлений", error: error.message });
  }
};

/**
 * Получение уведомления по ID
 */
const getNotificationById = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.findFirst({
      where: {
        id,
        userId: req.user.id,
      },
    });

    if (!notification) {
      return res.status(404).json({ message: "Уведомление не найдено" });
    }

    res.json(notification);
  } catch (error) {
    console.error("Error fetching notification:", error);
    res
      .status(500)
      .json({ message: "Ошибка загрузки уведомления", error: error.message });
  }
};

/**
 * Получение статистики уведомлений
 */
const getNotificationStats = async (req, res) => {
  try {
    const [total, unread, read, important, today, thisWeek] = await Promise.all(
      [
        prisma.notification.count({ where: { userId: req.user.id } }),
        prisma.notification.count({
          where: { userId: req.user.id, isRead: false },
        }),
        prisma.notification.count({
          where: { userId: req.user.id, isRead: true },
        }),
        prisma.notification.count({
          where: {
            userId: req.user.id,
            type: { in: ["calibration_due", "overdue_return"] },
          },
        }),
        prisma.notification.count({
          where: {
            userId: req.user.id,
            createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
        }),
        prisma.notification.count({
          where: {
            userId: req.user.id,
            createdAt: {
              gte: new Date(new Date().setDate(new Date().getDate() - 7)),
            },
          },
        }),
      ]
    );

    res.json({
      total,
      unread,
      read,
      important,
      today,
      thisWeek,
      readPercentage: total > 0 ? ((read / total) * 100).toFixed(1) : 0,
    });
  } catch (error) {
    console.error("Error fetching notification stats:", error);
    res
      .status(500)
      .json({ message: "Ошибка загрузки статистики", error: error.message });
  }
};

/**
 * Получение количества непрочитанных уведомлений
 */
const getUnreadCount = async (req, res) => {
  try {
    const count = await prisma.notification.count({
      where: { userId: req.user.id, isRead: false },
    });

    res.json({ count });
  } catch (error) {
    console.error("Error fetching unread count:", error);
    res.status(500).json({
      message: "Ошибка загрузки количества уведомлений",
      error: error.message,
    });
  }
};

// ==================== ОБНОВЛЕНИЕ УВЕДОМЛЕНИЙ ====================

/**
 * Отметить уведомление как прочитанное
 */
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.update({
      where: { id, userId: req.user.id },
      data: { isRead: true, readAt: new Date() },
    });

    res.json(notification);
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res
      .status(500)
      .json({ message: "Ошибка обновления уведомления", error: error.message });
  }
};

/**
 * Отметить все уведомления как прочитанные
 */
const markAllAsRead = async (req, res) => {
  try {
    const result = await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    res.json({
      message: "Все уведомления отмечены как прочитанные",
      count: result.count,
    });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    res
      .status(500)
      .json({ message: "Ошибка обновления уведомлений", error: error.message });
  }
};

// ==================== УДАЛЕНИЕ УВЕДОМЛЕНИЙ ====================

/**
 * Удалить уведомление
 */
const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.notification.delete({
      where: { id, userId: req.user.id },
    });

    res.json({ message: "Уведомление удалено" });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res
      .status(500)
      .json({ message: "Ошибка удаления уведомления", error: error.message });
  }
};

/**
 * Удалить все уведомления пользователя
 */
const deleteAllNotifications = async (req, res) => {
  try {
    const result = await prisma.notification.deleteMany({
      where: { userId: req.user.id },
    });

    res.json({
      message: "Все уведомления удалены",
      count: result.count,
    });
  } catch (error) {
    console.error("Error deleting all notifications:", error);
    res
      .status(500)
      .json({ message: "Ошибка удаления уведомлений", error: error.message });
  }
};

/**
 * Массовое удаление уведомлений по IDs
 */
const bulkDeleteNotifications = async (req, res) => {
  try {
    const { ids } = req.body;

    const result = await prisma.notification.deleteMany({
      where: {
        id: { in: ids },
        userId: req.user.id,
      },
    });

    res.json({
      message: `Удалено ${result.count} уведомлений`,
      count: result.count,
    });
  } catch (error) {
    console.error("Error bulk deleting notifications:", error);
    res
      .status(500)
      .json({ message: "Ошибка удаления уведомлений", error: error.message });
  }
};

// ==================== PUSH УВЕДОМЛЕНИЯ ====================

/**
 * Подписка на push-уведомления
 */
const subscribeToPush = async (req, res) => {
  try {
    const { subscription } = req.body;

    // Сохраняем подписку в базу данных
    const pushSubscription = await prisma.pushSubscription.upsert({
      where: { userId: req.user.id },
      update: { subscription: subscription, updatedAt: new Date() },
      create: {
        userId: req.user.id,
        subscription: subscription,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    res.json({ message: "Подписка оформлена", subscription: pushSubscription });
  } catch (error) {
    console.error("Error subscribing to push:", error);
    res.status(500).json({ message: "Ошибка подписки", error: error.message });
  }
};

/**
 * Отписка от push-уведомлений
 */
const unsubscribeFromPush = async (req, res) => {
  try {
    await prisma.pushSubscription.delete({
      where: { userId: req.user.id },
    });

    res.json({ message: "Отписка оформлена" });
  } catch (error) {
    console.error("Error unsubscribing from push:", error);
    res.status(500).json({ message: "Ошибка отписки", error: error.message });
  }
};

// ==================== ТЕСТОВЫЕ МЕТОДЫ ====================

/**
 * Отправка тестового уведомления (только для разработки)
 */
const sendTestNotification = async (req, res) => {
  try {
    const testNotification = await prisma.notification.create({
      data: {
        userId: req.user.id,
        type: "test",
        title: "Тестовое уведомление",
        message: "Это тестовое уведомление для проверки работы системы",
        link: "/dashboard",
        metadata: { test: true, timestamp: new Date().toISOString() },
      },
    });

    res.json({
      message: "Тестовое уведомление отправлено",
      notification: testNotification,
    });
  } catch (error) {
    console.error("Error sending test notification:", error);
    res.status(500).json({
      message: "Ошибка отправки тестового уведомления",
      error: error.message,
    });
  }
};

/**
 * Создание уведомления (для внутреннего использования)
 */
const createNotification = async (
  userId,
  type,
  title,
  message,
  link = null,
  metadata = null
) => {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        link,
        metadata,
      },
    });
    return notification;
  } catch (error) {
    console.error("Error creating notification:", error);
    return null;
  }
};

// ==================== ЭКСПОРТ ====================

module.exports = {
  getNotifications,
  getNotificationById,
  getNotificationStats,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  bulkDeleteNotifications,
  subscribeToPush,
  unsubscribeFromPush,
  sendTestNotification,
  createNotification, // для внутреннего использования другими контроллерами
};
