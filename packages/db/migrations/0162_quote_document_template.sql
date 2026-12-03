ALTER TABLE `quotes` ADD `document_template_id` text;--> statement-breakpoint
-- The quote document's footer and generic client moved into its template (6.4.0 Step 22a); never released.
DELETE FROM `settings` WHERE `key` IN ('quoteFooter', 'quoteGenericClient');
