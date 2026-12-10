-- 6.5.0 Step 11: an email template's message becomes sections (ADR-0026). SQL can't read Markdown:
-- the message moves into `content.markdown`, and the server turns it into sections at start
-- (`upgradeEmailTemplates`), before anything reads the templates.
ALTER TABLE `email_templates` ADD `content` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
UPDATE `email_templates` SET `content` = json_object('markdown', `body`);--> statement-breakpoint
ALTER TABLE `email_templates` DROP COLUMN `body`;
