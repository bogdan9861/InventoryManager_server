-- CreateTable
CREATE TABLE `notification_settings` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `email_notifications` BOOLEAN NOT NULL DEFAULT true,
    `push_notifications` BOOLEAN NOT NULL DEFAULT true,
    `device_checkout` BOOLEAN NOT NULL DEFAULT true,
    `device_checkin` BOOLEAN NOT NULL DEFAULT true,
    `device_reservation` BOOLEAN NOT NULL DEFAULT true,
    `calibration_reminder` BOOLEAN NOT NULL DEFAULT true,
    `overdue_return` BOOLEAN NOT NULL DEFAULT true,
    `reminder_days` INTEGER NOT NULL DEFAULT 3,
    `notification_frequency` VARCHAR(191) NOT NULL DEFAULT 'instant',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notification_settings_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_settings` (
    `id` VARCHAR(191) NOT NULL,
    `system_name` VARCHAR(191) NOT NULL DEFAULT 'Система учёта приборов и устройств',
    `company_name` VARCHAR(191) NOT NULL DEFAULT 'ООО ''Технологии''',
    `currency` VARCHAR(191) NOT NULL DEFAULT 'RUB',
    `penalty_rate` DOUBLE NOT NULL DEFAULT 1,
    `default_loan_period` INTEGER NOT NULL DEFAULT 14,
    `calibration_reminder_days` INTEGER NOT NULL DEFAULT 30,
    `session_timeout` INTEGER NOT NULL DEFAULT 60,
    `max_login_attempts` INTEGER NOT NULL DEFAULT 5,
    `require_strong_password` BOOLEAN NOT NULL DEFAULT true,
    `audit_log_retention` INTEGER NOT NULL DEFAULT 365,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `backups` (
    `id` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `file_path` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `created_by` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notification_settings` ADD CONSTRAINT `notification_settings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `backups` ADD CONSTRAINT `backups_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
