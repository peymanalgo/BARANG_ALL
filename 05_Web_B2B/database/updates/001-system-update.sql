-- 001 — System update page («بروزرسانی سیستم»): brings installations from before this version to the state of a fresh install.
-- Every statement is a no-op when the automatic upgrade (Installer::upgrade) already did the same on the first request
-- after the upload; the file then only gets recorded as applied.

CREATE TABLE IF NOT EXISTS `updates` (
  `name` VARCHAR(120) NOT NULL,
  `checksum` CHAR(40) NOT NULL,
  `applied_at` DATETIME NOT NULL,
  `took` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `permissions` (`key`, `grp`, `label`, `sort`)
SELECT 'update.view', 'سامانه', 'مشاهده «بروزرسانی سیستم»', (SELECT COALESCE(MAX(`sort`), 0) + 1 FROM `permissions`) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `key` = 'update.view');

INSERT INTO `permissions` (`key`, `grp`, `label`, `sort`)
SELECT 'update.edit', 'سامانه', 'مدیریت «بروزرسانی سیستم»', (SELECT COALESCE(MAX(`sort`), 0) + 2 FROM `permissions`) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `key` = 'update.edit');

-- same roles as the automatic permission sync: system administrators may update, the viewer role only watches
INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permissions` p ON p.`key` IN ('update.view', 'update.edit')
WHERE r.`slug` IN ('superadmin', 'admin')
  AND NOT EXISTS (SELECT 1 FROM `role_permissions` rp WHERE rp.`role_id` = r.`id` AND rp.`permission_id` = p.`id`);

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permissions` p ON p.`key` = 'update.view'
WHERE r.`slug` = 'viewer'
  AND NOT EXISTS (SELECT 1 FROM `role_permissions` rp WHERE rp.`role_id` = r.`id` AND rp.`permission_id` = p.`id`);
