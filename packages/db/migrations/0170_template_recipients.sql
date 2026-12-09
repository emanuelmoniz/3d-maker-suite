ALTER TABLE `email_templates` ADD `to` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `email_templates` ADD `cc` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `email_templates` ADD `bcc` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
-- 6.5.0 Step 4: the Send quote window started To with the client's email for every quote template, so
-- each one, the user's own too, keeps doing that.
UPDATE `email_templates` SET `to` = '["{{client.email}}"]' WHERE `type` = 'quote';
