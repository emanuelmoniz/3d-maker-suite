CREATE TABLE `filament_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`color_id` text NOT NULL,
	`kind` text NOT NULL,
	`code` text NOT NULL,
	`grams` real,
	`refill` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`color_id`) REFERENCES `filament_colors`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "filament_codes_kind_ck" CHECK("filament_codes"."kind" IN ('gtin', 'article', 'other'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `filament_codes_uq` ON `filament_codes` (`color_id`,`kind`,`code`);--> statement-breakpoint
CREATE INDEX `filament_codes_code_idx` ON `filament_codes` (`code`);--> statement-breakpoint
CREATE TABLE `filament_colors` (
	`id` text PRIMARY KEY NOT NULL,
	`name_id` text NOT NULL,
	`color_name` text NOT NULL,
	`color_hex` text DEFAULT '#808080' NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`name_id`) REFERENCES `filament_names`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `filament_colors_uq` ON `filament_colors` (`name_id`,"color_name" COLLATE NOCASE);--> statement-breakpoint
CREATE TABLE `filament_names` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text,
	`material_id` text NOT NULL,
	`name` text NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `filament_brands`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`material_id`) REFERENCES `filament_materials`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `filament_names_uq` ON `filament_names` (`brand_id`,`material_id`,"name" COLLATE NOCASE) WHERE "filament_names"."brand_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `filament_names_generic_uq` ON `filament_names` (`material_id`,"name" COLLATE NOCASE) WHERE "filament_names"."brand_id" IS NULL;--> statement-breakpoint
CREATE INDEX `filament_names_brand_idx` ON `filament_names` (`brand_id`);--> statement-breakpoint
CREATE INDEX `filament_names_material_idx` ON `filament_names` (`material_id`);--> statement-breakpoint
ALTER TABLE `spools` ADD `color_id` text REFERENCES filament_colors(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `spools_color_idx` ON `spools` (`color_id`);