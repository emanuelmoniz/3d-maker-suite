-- 6.9.0 Step 5g: quotes, orders and users can be tagged. Same rebuild as 0041, now with the three
-- new types: the prints trigger points at `taggings`, which blocks the rebuild, so drop it and
-- recreate it (as 0155 left it).
DROP TRIGGER `prints_taggings_cleanup`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_taggings` (
	`tag_id` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	PRIMARY KEY(`tag_id`, `entity_type`, `entity_id`),
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "taggings_entity_type_ck" CHECK("__new_taggings"."entity_type" IN ('project', 'print', 'spool', 'printer', 'accessory', 'quote', 'order', 'user'))
);
--> statement-breakpoint
INSERT INTO `__new_taggings`("tag_id", "entity_type", "entity_id") SELECT "tag_id", "entity_type", "entity_id" FROM `taggings`;--> statement-breakpoint
DROP TABLE `taggings`;--> statement-breakpoint
ALTER TABLE `__new_taggings` RENAME TO `taggings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `taggings_entity_idx` ON `taggings` (`entity_type`,`entity_id`);--> statement-breakpoint
ALTER TABLE `tags` ADD `entity_types` text DEFAULT '["project","print","spool","printer","accessory","quote","order","user"]' NOT NULL;--> statement-breakpoint
CREATE TRIGGER `prints_taggings_cleanup` AFTER DELETE ON `prints` BEGIN
	DELETE FROM `taggings` WHERE `entity_type` = 'print' AND `entity_id` = OLD.`id`;
END;--> statement-breakpoint
-- A tag in use can be used where it is used, in the order of TAGGABLE_TYPES; a tag on nothing
-- keeps the default, every type.
UPDATE `tags` SET `entity_types` = (
  SELECT json_group_array(`entity_type`) FROM (
    SELECT DISTINCT `entity_type` FROM `taggings` WHERE `taggings`.`tag_id` = `tags`.`id`
    ORDER BY instr(',project,print,spool,printer,accessory,quote,order,user,', ',' || `entity_type` || ',')
  )
) WHERE EXISTS (SELECT 1 FROM `taggings` WHERE `taggings`.`tag_id` = `tags`.`id`);--> statement-breakpoint
-- The Tags tab's changes and deletes, for everyone's tags (ADR-0016): the built-in Admin role only.
UPDATE `roles` SET `permissions` = json_set(`permissions`,
  '$."tags.manage"', json(iif(`built_in` = 'admin', 'true', 'false')));
