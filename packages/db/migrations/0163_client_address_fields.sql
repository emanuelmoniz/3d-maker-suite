ALTER TABLE `clients` ADD `address_line1` text;--> statement-breakpoint
ALTER TABLE `clients` ADD `address_line2` text;--> statement-breakpoint
ALTER TABLE `clients` ADD `postal_code` text;--> statement-breakpoint
ALTER TABLE `clients` ADD `city` text;--> statement-breakpoint
ALTER TABLE `clients` ADD `country` text;--> statement-breakpoint
-- The one free-text address became five fields (6.4.0 Step 22a). Nothing is guessed apart: the
-- first line is line 1, the others join into line 2.
UPDATE `clients` SET `address` = replace(replace(replace(trim(replace(`address`, char(13), ''), ' ' || char(10)), char(10) || char(10), char(10)), char(10) || char(10), char(10)), char(10) || char(10), char(10)) WHERE `address` IS NOT NULL;--> statement-breakpoint
UPDATE `clients` SET
  `address_line1` = nullif(trim(CASE WHEN instr(`address`, char(10)) > 0 THEN substr(`address`, 1, instr(`address`, char(10)) - 1) ELSE `address` END), ''),
  `address_line2` = nullif(CASE WHEN instr(`address`, char(10)) > 0 THEN trim(replace(substr(`address`, instr(`address`, char(10)) + 1), char(10), ', ')) END, '')
WHERE `address` IS NOT NULL;--> statement-breakpoint
-- Saved templates: `{{company.address}}` and `{{client.address}}` give way to a variable per field
-- (`\n` is a line break inside the saved JSON).
UPDATE `settings` SET `value` = replace(replace(`value`,
  '{{company.address}}', '{{company.addressLine1}}\n{{company.addressLine2}}\n{{company.postalCode}} {{company.city}}\n{{company.country}}'),
  '{{client.address}}', '{{client.addressLine1}}\n{{client.addressLine2}}\n{{client.postalCode}} {{client.city}}\n{{client.country}}')
WHERE `key` IN ('documentTemplates', 'emailTemplates');
