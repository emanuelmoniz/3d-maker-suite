-- Step 8h: a slot no source gave grams for is "grams unknown" (null), never 0 g. Nothing points at
-- usages by a foreign key. The migrator runs in one transaction, where `foreign_keys=OFF` is
-- ignored, so checks wait for the commit (as in 0104).
PRAGMA defer_foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_print_filament_usages` (
	`id` text PRIMARY KEY NOT NULL,
	`print_id` text NOT NULL,
	`spool_id` text,
	`grams` real,
	`slot` integer,
	`material` text,
	`color_hex` text,
	`dismissed` integer DEFAULT false NOT NULL,
	`grams_source` text,
	`grams_estimated` integer DEFAULT false NOT NULL,
	`suggested_spool_id` text,
	`rfid` text,
	`source_spool` text,
	`charged_at_source` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`print_id`) REFERENCES `prints`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`spool_id`) REFERENCES `spools`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`suggested_spool_id`) REFERENCES `spools`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_print_filament_usages`("id", "print_id", "spool_id", "grams", "slot", "material", "color_hex", "dismissed", "grams_source", "grams_estimated", "suggested_spool_id", "rfid", "source_spool", "charged_at_source") SELECT "id", "print_id", "spool_id", "grams", "slot", "material", "color_hex", "dismissed", "grams_source", "grams_estimated", "suggested_spool_id", "rfid", "source_spool", "charged_at_source" FROM `print_filament_usages`;--> statement-breakpoint
DROP TABLE `print_filament_usages`;--> statement-breakpoint
ALTER TABLE `__new_print_filament_usages` RENAME TO `print_filament_usages`;--> statement-breakpoint
CREATE INDEX `print_filament_usages_print_idx` ON `print_filament_usages` (`print_id`);--> statement-breakpoint
CREATE INDEX `print_filament_usages_spool_idx` ON `print_filament_usages` (`spool_id`);--> statement-breakpoint
-- The slots an integration reported with no grams waited at 0 g with no spool: unknown.
UPDATE `print_filament_usages` SET `grams` = NULL
WHERE `spool_id` IS NULL AND `grams` = 0 AND `grams_source` IS NULL
	AND `print_id` IN (SELECT `id` FROM `prints` WHERE `origin` = 'integration');
