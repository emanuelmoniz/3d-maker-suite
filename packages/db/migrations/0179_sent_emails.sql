CREATE TABLE `email_attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`email_id` text NOT NULL,
	`filename` text NOT NULL,
	`content_type` text NOT NULL,
	`cid` text,
	`size` integer NOT NULL,
	`sha256` text NOT NULL,
	`removed_at` text,
	FOREIGN KEY (`email_id`) REFERENCES `emails`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `email_attachments_email_idx` ON `email_attachments` (`email_id`);--> statement-breakpoint
CREATE INDEX `email_attachments_sha_idx` ON `email_attachments` (`sha256`);--> statement-breakpoint
CREATE TABLE `emails` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`sent_at` text NOT NULL,
	`quote_id` text,
	`order_id` text,
	`item_label` text,
	`order_status` text,
	`user_id` text,
	`user_name` text,
	`to` text NOT NULL,
	`cc` text DEFAULT '[]' NOT NULL,
	`bcc` text DEFAULT '[]' NOT NULL,
	`subject` text NOT NULL,
	`html` text,
	`text` text,
	`content_size` integer DEFAULT 0 NOT NULL,
	`content_removed_at` text,
	`template_name` text,
	`from_name` text,
	`from_address` text,
	`resent_from_id` text,
	FOREIGN KEY (`quote_id`) REFERENCES `quotes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`resent_from_id`) REFERENCES `emails`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `emails_sent_idx` ON `emails` (`sent_at`);--> statement-breakpoint
CREATE INDEX `emails_quote_idx` ON `emails` (`quote_id`);--> statement-breakpoint
CREATE INDEX `emails_order_idx` ON `emails` (`order_id`);--> statement-breakpoint
ALTER TABLE `quotes` ADD `sent_at` text;--> statement-breakpoint
UPDATE `quotes` SET `sent_at` = (SELECT max(s.`sent_at`) FROM `quote_sends` s WHERE s.`quote_id` = `quotes`.`id`);--> statement-breakpoint
-- Every send of a quote, with its id; its message was never kept.
INSERT INTO `emails` (`id`, `type`, `sent_at`, `quote_id`, `item_label`, `user_id`, `user_name`, `to`, `cc`, `bcc`, `subject`, `template_name`, `from_name`, `from_address`)
SELECT s.`id`, 'quote', s.`sent_at`, s.`quote_id`, q.`year` || '/' || printf('%03d', q.`number`), s.`user_id`, s.`user_name`, s.`to`, s.`cc`, s.`bcc`, s.`subject`, s.`template_name`, s.`from_name`, s.`from_address`
FROM `quote_sends` s JOIN `quotes` q ON q.`id` = s.`quote_id`;--> statement-breakpoint
DROP TABLE `quote_sends`;
