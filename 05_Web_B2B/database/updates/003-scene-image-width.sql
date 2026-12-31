-- 003 — A collage scene may hold several background images (comma-separated paths, as the scene form's hint says);
-- collage_scenes.scene_image was VARCHAR(200) and a third or fourth path was cut off silently. Same width as the
-- worlds table (collage_worlds.scene_image). Plain DDL: runs statement by statement, harmless to repeat.

ALTER TABLE `collage_scenes` MODIFY `scene_image` VARCHAR(500) NULL;
