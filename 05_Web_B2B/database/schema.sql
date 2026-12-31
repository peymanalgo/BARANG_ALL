-- BARANG B2B CMS — MySQL 8 / MariaDB 10.4+ schema
-- All tables are created with "IF NOT EXISTS"; the installer is safe to re-run.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `grp` VARCHAR(40) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `value` MEDIUMTEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_setting` (`grp`, `name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sections` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(40) NOT NULL,
  `title_fa` VARCHAR(120) NULL COMMENT 'admin label',
  `chapter_fa` VARCHAR(120) NULL COMMENT 'chapter name (rail / indicator / chapter dialog)',
  `chapter_en` VARCHAR(120) NULL,
  `chapter_es` VARCHAR(120) NULL,
  `accent` VARCHAR(20) NULL,
  `anchor` VARCHAR(60) NULL COMMENT 'DOM id used by #anchors',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_section` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `menus` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(40) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_menu` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `menu_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `menu_id` INT UNSIGNED NOT NULL,
  `parent_id` INT UNSIGNED NULL,
  `title_fa` VARCHAR(255) NOT NULL,
  `title_en` VARCHAR(255) NULL,
  `title_es` VARCHAR(255) NULL,
  `url` VARCHAR(500) NOT NULL,
  `target` VARCHAR(20) NOT NULL DEFAULT '',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_menu` (`menu_id`, `sort`),
  CONSTRAINT `fk_menu_item_menu` FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pages` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(120) NOT NULL,
  `title_fa` VARCHAR(255) NOT NULL,
  `title_en` VARCHAR(255) NULL,
  `title_es` VARCHAR(255) NULL,
  `excerpt_fa` TEXT NULL,
  `excerpt_en` TEXT NULL,
  `excerpt_es` TEXT NULL,
  `body_fa` MEDIUMTEXT NULL,
  `body_en` MEDIUMTEXT NULL,
  `body_es` MEDIUMTEXT NULL,
  `image` VARCHAR(500) NULL,
  `template` VARCHAR(40) NOT NULL DEFAULT 'default',
  `status` VARCHAR(20) NOT NULL DEFAULT 'published',
  `seo_title_fa` VARCHAR(255) NULL,
  `seo_title_en` VARCHAR(255) NULL,
  `seo_title_es` VARCHAR(255) NULL,
  `meta_fa` VARCHAR(500) NULL,
  `meta_en` VARCHAR(500) NULL,
  `meta_es` VARCHAR(500) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_page_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `services` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `accent` VARCHAR(20) NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `title_es` VARCHAR(200) NULL,
  `title_fa` VARCHAR(200) NULL,
  `desc_en` TEXT NULL,
  `desc_es` TEXT NULL,
  `desc_fa` TEXT NULL,
  `image` VARCHAR(500) NULL,
  `alt_fa` VARCHAR(300) NULL,
  `alt_en` VARCHAR(300) NULL,
  `alt_es` VARCHAR(300) NULL,
  `fa_text` MEDIUMTEXT NULL,
  `en_text` MEDIUMTEXT NULL,
  `es_text` MEDIUMTEXT NULL,
  `source_url` VARCHAR(500) NULL,
  `source_name` VARCHAR(120) NULL,
  `service` VARCHAR(40) NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `service_tags` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `service_id` INT UNSIGNED NOT NULL,
  `label_fa` VARCHAR(200) NULL,
  `label_en` VARCHAR(200) NULL,
  `label_es` VARCHAR(200) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_service_tag` (`service_id`, `sort`),
  CONSTRAINT `fk_service_tag` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `process_steps` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `code` VARCHAR(40) NULL,
  `core` VARCHAR(40) NULL,
  `name_fa` VARCHAR(200) NOT NULL,
  `name_en` VARCHAR(200) NULL,
  `name_es` VARCHAR(200) NULL,
  `desc_fa` VARCHAR(500) NULL,
  `desc_en` VARCHAR(500) NULL,
  `desc_es` VARCHAR(500) NULL,
  `image` VARCHAR(500) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `story_scenes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `index_fa` VARCHAR(40) NULL,
  `index_en` VARCHAR(60) NULL,
  `index_es` VARCHAR(60) NULL,
  `index_label_fa` VARCHAR(60) NULL,
  `index_label_en` VARCHAR(60) NULL,
  `index_label_es` VARCHAR(60) NULL,
  `title_fa` VARCHAR(500) NULL,
  `title_en` VARCHAR(500) NULL,
  `title_es` VARCHAR(500) NULL,
  `en_line` VARCHAR(500) NULL,
  `small_fa` VARCHAR(1000) NULL,
  `small_en` VARCHAR(1000) NULL,
  `small_es` VARCHAR(1000) NULL,
  `caption` VARCHAR(1000) NULL,
  `intro_fa` MEDIUMTEXT NULL,
  `intro_en` MEDIUMTEXT NULL,
  `intro_es` MEDIUMTEXT NULL,
  `plate_image` VARCHAR(500) NULL,
  `plate_alt` VARCHAR(300) NULL,
  `plate_label_fa` VARCHAR(300) NULL,
  `plate_label_en` VARCHAR(300) NULL,
  `plate_label_es` VARCHAR(300) NULL,
  `plate_caption` VARCHAR(300) NULL,
  `tab_fa` VARCHAR(100) NULL,
  `tab_en` VARCHAR(100) NULL,
  `tab_es` VARCHAR(100) NULL,
  `concept` VARCHAR(20) NULL,
  `has_film_link` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `story_values` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `scene_id` INT UNSIGNED NOT NULL,
  `color` VARCHAR(20) NULL,
  `name_fa` VARCHAR(100) NULL,
  `name_en` VARCHAR(100) NULL,
  `name_es` VARCHAR(100) NULL,
  `desc_fa` VARCHAR(300) NULL,
  `desc_en` VARCHAR(300) NULL,
  `desc_es` VARCHAR(300) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_story_value` (`scene_id`, `sort`),
  CONSTRAINT `fk_story_value` FOREIGN KEY (`scene_id`) REFERENCES `story_scenes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `collage_art` (
  `id` INT UNSIGNED NOT NULL,
  `file` VARCHAR(500) NOT NULL,
  `ratio` DECIMAL(7,5) NOT NULL DEFAULT 0.66667,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `collage_worlds` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `name` VARCHAR(200) NULL,
  `name_fa` VARCHAR(200) NULL,
  `name_en` VARCHAR(200) NULL,
  `name_es` VARCHAR(200) NULL,
  `aria_fa` VARCHAR(300) NULL,
  `aria_en` VARCHAR(300) NULL,
  `aria_es` VARCHAR(300) NULL,
  `accent` VARCHAR(20) NULL,
  `heritage` TINYINT(1) NOT NULL DEFAULT 0,
  `thumb` VARCHAR(500) NULL,
  `scene_image` VARCHAR(500) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `collage_scenes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `world_id` INT UNSIGNED NOT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `category` INT NOT NULL DEFAULT 0,
  `layer` INT NOT NULL DEFAULT 0,
  `arrangement_en` VARCHAR(200) NULL,
  `arrangement_es` VARCHAR(200) NULL,
  `arrangement_fa` VARCHAR(200) NULL,
  `heritage` TINYINT(1) NOT NULL DEFAULT 0,
  `bg` VARCHAR(40) NULL,
  `scene_image` VARCHAR(500) NULL,
  `color` VARCHAR(20) NULL,
  `has_edge` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_scene_world` (`world_id`, `sort`),
  CONSTRAINT `fk_scene_world` FOREIGN KEY (`world_id`) REFERENCES `collage_worlds` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `collage_pieces` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `scene_id` INT UNSIGNED NOT NULL,
  `slot` INT NOT NULL DEFAULT 0,
  `art_id` INT UNSIGNED NULL,
  `x` DECIMAL(6,2) NOT NULL DEFAULT 50,
  `y` DECIMAL(6,2) NOT NULL DEFAULT 50,
  `rot` DECIMAL(6,2) NOT NULL DEFAULT 0,
  `mx` DECIMAL(6,2) NOT NULL DEFAULT 50,
  `my` DECIMAL(6,2) NOT NULL DEFAULT 50,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_piece` (`scene_id`, `slot`),
  CONSTRAINT `fk_piece_scene` FOREIGN KEY (`scene_id`) REFERENCES `collage_scenes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kb_topics` (
  `id` VARCHAR(40) NOT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `data_title` VARCHAR(300) NULL,
  `title_fa` VARCHAR(500) NULL,
  `title_en` VARCHAR(500) NULL,
  `title_es` VARCHAR(500) NULL,
  `article_fa` MEDIUMTEXT NULL,
  `article_en` MEDIUMTEXT NULL,
  `article_es` MEDIUMTEXT NULL,
  `reading_label_fa` VARCHAR(200) NULL,
  `reading_label_en` VARCHAR(200) NULL,
  `reading_label_es` VARCHAR(200) NULL,
  `references_label_fa` VARCHAR(100) NULL,
  `references_label_en` VARCHAR(100) NULL,
  `references_label_es` VARCHAR(100) NULL,
  `index_note_fa` VARCHAR(500) NULL,
  `index_note_en` VARCHAR(500) NULL,
  `index_note_es` VARCHAR(500) NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kb_reading` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `topic_id` VARCHAR(40) NOT NULL,
  `target` VARCHAR(40) NOT NULL,
  `fa` VARCHAR(300) NULL,
  `en` VARCHAR(300) NULL,
  `es` VARCHAR(300) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_reading_topic` (`topic_id`, `sort`),
  CONSTRAINT `fk_reading_topic` FOREIGN KEY (`topic_id`) REFERENCES `kb_topics` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kb_references` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `topic_id` VARCHAR(40) NOT NULL,
  `url` VARCHAR(500) NULL,
  `fa` VARCHAR(300) NULL,
  `en` VARCHAR(300) NULL,
  `es` VARCHAR(300) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_reference_topic` (`topic_id`, `sort`),
  CONSTRAINT `fk_reference_topic` FOREIGN KEY (`topic_id`) REFERENCES `kb_topics` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kb_terms` (
  `id` VARCHAR(40) NOT NULL,
  `topic_id` VARCHAR(40) NOT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `title_fa` VARCHAR(500) NULL,
  `title_en` VARCHAR(500) NULL,
  `title_es` VARCHAR(500) NULL,
  `draft_fa` MEDIUMTEXT NULL,
  `draft_en` MEDIUMTEXT NULL,
  `draft_es` MEDIUMTEXT NULL,
  `related` TEXT NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_term_topic` (`topic_id`, `sort`),
  CONSTRAINT `fk_term_topic` FOREIGN KEY (`topic_id`) REFERENCES `kb_topics` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `routes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sort` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `label_fa` VARCHAR(100) NULL,
  `label_en` VARCHAR(100) NULL,
  `label_es` VARCHAR(100) NULL,
  `title_fa` VARCHAR(200) NULL,
  `title_en` VARCHAR(200) NULL,
  `title_es` VARCHAR(200) NULL,
  `desc_fa` VARCHAR(1000) NULL,
  `desc_en` VARCHAR(1000) NULL,
  `desc_es` VARCHAR(1000) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `route_buttons` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `route_id` INT UNSIGNED NOT NULL,
  `label_fa` VARCHAR(200) NULL,
  `label_en` VARCHAR(200) NULL,
  `label_es` VARCHAR(200) NULL,
  `style` VARCHAR(20) NOT NULL DEFAULT 'out',
  `service` VARCHAR(40) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_route_button` (`route_id`, `sort`),
  CONSTRAINT `fk_route_button` FOREIGN KEY (`route_id`) REFERENCES `routes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `forms` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(40) NOT NULL,
  `title_fa` VARCHAR(120) NULL,
  `title_en` VARCHAR(120) NULL,
  `title_es` VARCHAR(120) NULL,
  `button_fa` VARCHAR(100) NULL,
  `button_en` VARCHAR(100) NULL,
  `button_es` VARCHAR(100) NULL,
  `success_fa` VARCHAR(500) NULL,
  `success_en` VARCHAR(500) NULL,
  `success_es` VARCHAR(500) NULL,
  `error_fa` VARCHAR(300) NULL,
  `error_en` VARCHAR(300) NULL,
  `error_es` VARCHAR(300) NULL,
  `note_fa` VARCHAR(300) NULL,
  `note_en` VARCHAR(300) NULL,
  `note_es` VARCHAR(300) NULL,
  `email_to` VARCHAR(200) NULL,
  `notify` TINYINT(1) NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_form_key` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `form_fields` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `form_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(60) NOT NULL,
  `type` VARCHAR(20) NOT NULL DEFAULT 'text',
  `label_fa` VARCHAR(200) NULL,
  `label_en` VARCHAR(200) NULL,
  `label_es` VARCHAR(200) NULL,
  `placeholder_fa` VARCHAR(200) NULL,
  `placeholder_en` VARCHAR(200) NULL,
  `placeholder_es` VARCHAR(200) NULL,
  `required` TINYINT(1) NOT NULL DEFAULT 0,
  `wide` TINYINT(1) NOT NULL DEFAULT 0,
  `autocomplete` VARCHAR(60) NULL,
  `options` TEXT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_field_form` (`form_id`, `sort`),
  CONSTRAINT `fk_field_form` FOREIGN KEY (`form_id`) REFERENCES `forms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `form_submissions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `form_id` INT UNSIGNED NULL,
  `form_key` VARCHAR(40) NULL,
  `data` MEDIUMTEXT NULL,
  `lang` VARCHAR(5) NULL,
  `ip` VARCHAR(45) NULL,
  `user_agent` VARCHAR(255) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'new',
  `note` TEXT NULL,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_submission_status` (`status`, `created_at`),
  CONSTRAINT `fk_submission_form` FOREIGN KEY (`form_id`) REFERENCES `forms` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `media` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `path` VARCHAR(500) NOT NULL,
  `filename` VARCHAR(255) NULL,
  `mime` VARCHAR(100) NULL,
  `size` INT UNSIGNED NULL,
  `width` INT UNSIGNED NULL,
  `height` INT UNSIGNED NULL,
  `title` VARCHAR(200) NULL,
  `alt_fa` VARCHAR(300) NULL,
  `alt_en` VARCHAR(300) NULL,
  `alt_es` VARCHAR(300) NULL,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_media_path` (`path`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `translations` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `fa` VARCHAR(1000) NULL,
  `en` VARCHAR(1000) NULL,
  `es` VARCHAR(1000) NULL,
  `is_override` TINYINT(1) NOT NULL DEFAULT 0,
  `note` VARCHAR(200) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(60) NOT NULL,
  `description` VARCHAR(255) NULL,
  `is_super` TINYINT(1) NOT NULL DEFAULT 0,
  `is_system` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `permissions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(80) NOT NULL,
  `grp` VARCHAR(60) NOT NULL,
  `label` VARCHAR(120) NOT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permission_key` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `role_permissions` (
  `role_id` INT UNSIGNED NOT NULL,
  `permission_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`role_id`, `permission_id`),
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `email` VARCHAR(190) NULL,
  `password` VARCHAR(255) NOT NULL,
  `role_id` INT UNSIGNED NULL,
  `avatar` VARCHAR(500) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `last_login_at` DATETIME NULL,
  `last_login_ip` VARCHAR(45) NULL,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_username` (`username`),
  KEY `idx_user_email` (`email`),
  CONSTRAINT `fk_user_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(60) NULL,
  `ip` VARCHAR(45) NULL,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_attempt` (`username`, `created_at`),
  KEY `idx_attempt_ip` (`ip`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NULL,
  `username` VARCHAR(60) NULL,
  `action` VARCHAR(80) NULL,
  `subject` VARCHAR(80) NULL,
  `subject_id` VARCHAR(40) NULL,
  `data` MEDIUMTEXT NULL,
  `ip` VARCHAR(45) NULL,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_user` (`user_id`, `created_at`),
  KEY `idx_audit_subject` (`subject`, `subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Password reset links requested from the control-panel login page (token = sha256 of the secret sent by e-mail).
CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `token` CHAR(64) NOT NULL,
  `ip` VARCHAR(45) NULL,
  `created_at` DATETIME NULL,
  `expires_at` DATETIME NULL,
  `used_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_reset_token` (`token`),
  KEY `idx_reset_user` (`user_id`, `created_at`),
  CONSTRAINT `fk_reset_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 301 redirects for old addresses (old page slugs, imported sites).
CREATE TABLE IF NOT EXISTS `redirects` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `from_path` VARCHAR(255) NOT NULL,
  `to_url` VARCHAR(500) NOT NULL,
  `hits` INT UNSIGNED NOT NULL DEFAULT 0,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_redirect_from` (`from_path`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Visitor counters: one row per day and one row per (day, page).
CREATE TABLE IF NOT EXISTS `visit_days` (
  `day` DATE NOT NULL,
  `hits` INT UNSIGNED NOT NULL DEFAULT 0,
  `bots` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `visit_pages` (
  `day` DATE NOT NULL,
  `path` VARCHAR(190) NOT NULL,
  `hits` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`day`, `path`),
  KEY `idx_visit_path` (`path`, `day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Replies written from the inbox to the person who submitted a form.
CREATE TABLE IF NOT EXISTS `form_replies` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `submission_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NULL,
  `email_to` VARCHAR(190) NOT NULL,
  `subject` VARCHAR(255) NULL,
  `body` TEXT NULL,
  `sent` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reply_submission` (`submission_id`),
  CONSTRAINT `fk_reply_submission` FOREIGN KEY (`submission_id`) REFERENCES `form_submissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `updates` (
  `name` VARCHAR(120) NOT NULL,
  `checksum` CHAR(40) NOT NULL,
  `applied_at` DATETIME NOT NULL,
  `took` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
