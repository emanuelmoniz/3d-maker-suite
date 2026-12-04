CREATE TABLE `quote_sends` (
	`id` text PRIMARY KEY NOT NULL,
	`quote_id` text NOT NULL,
	`sent_at` text NOT NULL,
	`user_id` text,
	`user_name` text,
	`to` text NOT NULL,
	`cc` text DEFAULT '[]' NOT NULL,
	`bcc` text DEFAULT '[]' NOT NULL,
	`subject` text NOT NULL,
	`template_name` text,
	FOREIGN KEY (`quote_id`) REFERENCES `quotes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `quote_sends_quote_idx` ON `quote_sends` (`quote_id`,`sent_at`);