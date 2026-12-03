-- A quote gets several projects (6.4.0 Step 20): `quotes.project_id` becomes `quote_projects`.
-- The migrator runs in a transaction, where `foreign_keys=OFF` does nothing: dropping `quotes`
-- would set every `orders.quote_id` to null, so the links are kept aside and put back.
CREATE TABLE `__keep_quote_projects` AS SELECT `id` AS `quote_id`, `project_id` FROM `quotes` WHERE `project_id` IS NOT NULL;--> statement-breakpoint
CREATE TABLE `__keep_order_quotes` AS SELECT `id`, `quote_id` FROM `orders` WHERE `quote_id` IS NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_quotes` (
	`id` text PRIMARY KEY NOT NULL,
	`number` integer,
	`client_id` text,
	`name` text NOT NULL,
	`notes` text,
	`form` text NOT NULL,
	`cost` text NOT NULL,
	`quote` text NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
-- The form's copy of the project goes too: the quote's projects are the truth.
INSERT INTO `__new_quotes`("id", "number", "client_id", "name", "notes", "form", "cost", "quote", "archived_at", "created_at", "updated_at") SELECT "id", "number", "client_id", "name", "notes", CASE WHEN json_valid("form") THEN json_remove("form", '$.projectId') ELSE "form" END, "cost", "quote", "archived_at", "created_at", "updated_at" FROM `quotes`;--> statement-breakpoint
DROP TABLE `quotes`;--> statement-breakpoint
ALTER TABLE `__new_quotes` RENAME TO `quotes`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `quotes_client_idx` ON `quotes` (`client_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `quotes_number_uq` ON `quotes` (`number`);--> statement-breakpoint
CREATE TABLE `quote_projects` (
	`quote_id` text NOT NULL,
	`project_id` text NOT NULL,
	PRIMARY KEY(`quote_id`, `project_id`),
	FOREIGN KEY (`quote_id`) REFERENCES `quotes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `quote_projects_project_idx` ON `quote_projects` (`project_id`);--> statement-breakpoint
INSERT INTO `quote_projects`(`quote_id`, `project_id`) SELECT `quote_id`, `project_id` FROM `__keep_quote_projects`;--> statement-breakpoint
UPDATE `orders` SET `quote_id` = (SELECT k.`quote_id` FROM `__keep_order_quotes` k WHERE k.`id` = `orders`.`id`) WHERE `id` IN (SELECT `id` FROM `__keep_order_quotes`);--> statement-breakpoint
DROP TABLE `__keep_quote_projects`;--> statement-breakpoint
DROP TABLE `__keep_order_quotes`;
