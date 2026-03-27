-- AlterTable
ALTER TABLE `audit_logs` MODIFY `action` ENUM('device_created', 'device_updated', 'device_deleted', 'location_changed', 'status_changed', 'checked_out', 'checked_in', 'calibration_updated', 'user_created', 'user_updated', 'user_deleted', 'backup_created', 'backup_restored', 'backup_deleted') NOT NULL;
