CREATE TABLE `document_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`format` text NOT NULL,
	`layout` text NOT NULL,
	`content` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `document_templates_default_uq` ON `document_templates` (`type`) WHERE "document_templates"."is_default" = 1;--> statement-breakpoint
CREATE TABLE `email_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_templates_default_uq` ON `email_templates` (`type`) WHERE "email_templates"."is_default" = 1;--> statement-breakpoint
-- 6.5.0 Step 2: the saved template lists move from the preferences into the tables, as they are.
-- A built-in missing from a list is added by the server at start, as it was added on read before.
INSERT INTO `document_templates` (`id`, `name`, `type`, `is_default`, `format`, `layout`, `content`, `created_at`, `updated_at`)
SELECT
	json_extract(j.value, '$.id'),
	json_extract(j.value, '$.name'),
	json_extract(j.value, '$.type'),
	coalesce(json_extract(j.value, '$.isDefault'), 0),
	json_extract(j.value, '$.format'),
	coalesce(json_extract(j.value, '$.layout'), 'brandingLeft'),
	json_remove(j.value, '$.id', '$.name', '$.type', '$.isDefault', '$.format', '$.layout'),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM `settings` s, json_each(s.value) j
WHERE s.key = 'documentTemplates';--> statement-breakpoint
INSERT INTO `email_templates` (`id`, `name`, `type`, `is_default`, `subject`, `body`, `created_at`, `updated_at`)
SELECT
	json_extract(j.value, '$.id'),
	json_extract(j.value, '$.name'),
	json_extract(j.value, '$.type'),
	coalesce(json_extract(j.value, '$.isDefault'), 0),
	coalesce(json_extract(j.value, '$.subject'), ''),
	coalesce(json_extract(j.value, '$.body'), ''),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM `settings` s, json_each(s.value) j
WHERE s.key = 'emailTemplates';--> statement-breakpoint
DELETE FROM `settings` WHERE `key` IN ('documentTemplates', 'emailTemplates');