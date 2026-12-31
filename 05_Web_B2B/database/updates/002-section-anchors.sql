-- 002 — The chapters page («فصل‌ها و ترتیب بخش‌ها») used to blank `sections.anchor` on every save: the anchor is shown
-- read-only and was never posted, but the controller still wrote the empty value. The site's chapter rail and its menu
-- links (#hero-chapter, #glossary, …) depend on these anchors, so the built-in values are restored where they were wiped.
-- Runs once, only touches rows whose anchor is empty, and is a no-op on an installation that never saved that page.

UPDATE `sections` SET `anchor` = 'hero-chapter' WHERE `slug` = 'hero'        AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'about'       WHERE `slug` = 'story'       AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'film'        WHERE `slug` = 'film'        AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'system'      WHERE `slug` = 'system'      AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'services'    WHERE `slug` = 'services'    AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'glossary'    WHERE `slug` = 'knowledge'   AND (`anchor` IS NULL OR `anchor` = '');
UPDATE `sections` SET `anchor` = 'partnership' WHERE `slug` = 'partnership' AND (`anchor` IS NULL OR `anchor` = '');
