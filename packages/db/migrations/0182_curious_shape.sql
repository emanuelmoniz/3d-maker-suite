PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_logs` (
	`id` integer PRIMARY KEY NOT NULL,
	`time` text NOT NULL,
	`level` text NOT NULL,
	`module` text NOT NULL,
	`message` text NOT NULL,
	`detail` text,
	`actor` text,
	`size` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "logs_level_ck" CHECK("__new_logs"."level" IN ('info', 'success', 'warn', 'error'))
);
--> statement-breakpoint
-- The debug type is gone: its rows are deleted (6.8.0 Step 46). `size` has no old column; it is filled below.
DELETE FROM `logs` WHERE `level` = 'debug';--> statement-breakpoint
INSERT INTO `__new_logs`("id", "time", "level", "module", "message", "detail", "actor") SELECT "id", "time", "level", "module", "message", "detail", "actor" FROM `logs`;--> statement-breakpoint
DROP TABLE `logs`;--> statement-breakpoint
ALTER TABLE `__new_logs` RENAME TO `logs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `logs_time_idx` ON `logs` (`time`);--> statement-breakpoint
UPDATE `logs` SET `size` = length(CAST(`time` AS BLOB)) + length(CAST(`level` AS BLOB)) + length(CAST(`module` AS BLOB)) + coalesce(length(CAST(`actor` AS BLOB)), 0) + length(CAST(`message` AS BLOB)) + coalesce(length(CAST(`detail` AS BLOB)), 0);--> statement-breakpoint
-- Every install starts again at Error + Minimum (6.8.0 Step 46); logDetail has no row, so its default applies.
DELETE FROM `settings` WHERE `key` = 'logLevels';
