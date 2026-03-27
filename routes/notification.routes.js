const express = require("express");
const router = express.Router();
const { body, param, query } = require("express-validator");
const notificationController = require("../controllers/notification.controller");
const { auth } = require("../middleware/auth");
const { validate } = require("../middleware/validation");

// ==================== ВАЛИДАЦИЯ ====================

// Валидация для получения списка уведомлений
const validateGetNotifications = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Страница должна быть положительным числом"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Лимит должен быть от 1 до 100"),
  query("type").optional().isString().withMessage("Неверный тип уведомления"),
  query("isRead")
    .optional()
    .isBoolean()
    .withMessage("Статус должен быть true или false"),
  query("startDate").optional().isISO8601().withMessage("Неверный формат даты"),
  query("endDate").optional().isISO8601().withMessage("Неверный формат даты"),
  validate,
];

// Валидация для ID уведомления
const validateNotificationId = [
  param("id").notEmpty().withMessage("ID уведомления обязателен"),
  validate,
];

// ==================== МАРШРУТЫ ====================

/**
 * @route   GET /api/notifications
 * @desc    Получить список уведомлений пользователя
 * @access  Private
 */
router.get(
  "/",
  auth,
  validateGetNotifications,
  notificationController.getNotifications
);

/**
 * @route   GET /api/notifications/stats
 * @desc    Получить статистику уведомлений
 * @access  Private
 */
router.get("/stats", auth, notificationController.getNotificationStats);

/**
 * @route   GET /api/notifications/unread-count
 * @desc    Получить количество непрочитанных уведомлений
 * @access  Private
 */
router.get("/unread-count", auth, notificationController.getUnreadCount);

/**
 * @route   GET /api/notifications/:id
 * @desc    Получить уведомление по ID
 * @access  Private
 */
router.get(
  "/:id",
  auth,
  validateNotificationId,
  notificationController.getNotificationById
);

/**
 * @route   PATCH /api/notifications/:id/read
 * @desc    Отметить уведомление как прочитанное
 * @access  Private
 */
router.patch(
  "/:id/read",
  auth,
  validateNotificationId,
  notificationController.markAsRead
);

/**
 * @route   PATCH /api/notifications/mark-all-read
 * @desc    Отметить все уведомления как прочитанные
 * @access  Private
 */
router.patch("/mark-all-read", auth, notificationController.markAllAsRead);

/**
 * @route   DELETE /api/notifications/:id
 * @desc    Удалить уведомление
 * @access  Private
 */
router.delete(
  "/:id",
  auth,
  validateNotificationId,
  notificationController.deleteNotification
);

/**
 * @route   DELETE /api/notifications/delete-all
 * @desc    Удалить все уведомления пользователя
 * @access  Private
 */
router.delete(
  "/delete-all",
  auth,
  notificationController.deleteAllNotifications
);

/**
 * @route   POST /api/notifications/read-all
 * @desc    Отметить все уведомления как прочитанные (альтернативный метод)
 * @access  Private
 */
router.post("/read-all", auth, notificationController.markAllAsRead);

/**
 * @route   POST /api/notifications/bulk-delete
 * @desc    Удалить несколько уведомлений по IDs
 * @access  Private
 */
router.post(
  "/bulk-delete",
  auth,
  [
    body("ids").isArray().withMessage("IDs должны быть массивом"),
    body("ids.*").isString().withMessage("ID должен быть строкой"),
    validate,
  ],
  notificationController.bulkDeleteNotifications
);

/**
 * @route   POST /api/notifications/subscribe
 * @desc    Подписка на push-уведомления
 * @access  Private
 */
router.post(
  "/subscribe",
  auth,
  [
    body("subscription").isObject().withMessage("Неверные данные подписки"),
    validate,
  ],
  notificationController.subscribeToPush
);

/**
 * @route   DELETE /api/notifications/unsubscribe
 * @desc    Отписка от push-уведомлений
 * @access  Private
 */
router.delete("/unsubscribe", auth, notificationController.unsubscribeFromPush);

/**
 * @route   GET /api/notifications/test
 * @desc    Тестовое уведомление (только для разработки)
 * @access  Private
 */
if (process.env.NODE_ENV === "development") {
  router.get("/test", auth, notificationController.sendTestNotification);
}

module.exports = router;
