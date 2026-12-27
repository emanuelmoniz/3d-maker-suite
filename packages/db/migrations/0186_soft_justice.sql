CREATE TABLE `publication_images` (
	`id` text PRIMARY KEY NOT NULL,
	`publication_id` text NOT NULL,
	`path` text NOT NULL,
	`role` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`width` integer,
	`height` integer,
	FOREIGN KEY (`publication_id`) REFERENCES `publications`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "publication_images_role_ck" CHECK("publication_images"."role" IN ('cover', 'photo', 'profilePhoto', 'render'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `publication_images_uq` ON `publication_images` (`publication_id`,`path`,`role`);--> statement-breakpoint
CREATE TABLE `publications` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`platform` text NOT NULL,
	`upload_type` text DEFAULT 'original' NOT NULL,
	`source_link` text,
	`title` text DEFAULT '' NOT NULL,
	`description` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`category` text,
	`licence` text,
	`visibility` text,
	`files` text DEFAULT '[]' NOT NULL,
	`with_profile` integer DEFAULT false NOT NULL,
	`profile_file` text,
	`profile_title` text,
	`profile_description` text,
	`options` text DEFAULT '[]' NOT NULL,
	`confirmations` text DEFAULT '[]' NOT NULL,
	`url` text,
	`published_at` text,
	`published_files` text DEFAULT '[]' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "publications_upload_type_ck" CHECK("publications"."upload_type" IN ('original', 'remix'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `publications_project_platform_uq` ON `publications` (`project_id`,`platform`);