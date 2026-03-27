-- DropForeignKey
ALTER TABLE `transactions` DROP FOREIGN KEY `transactions_device_id_fkey`;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_device_id_fkey` FOREIGN KEY (`device_id`) REFERENCES `devices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
