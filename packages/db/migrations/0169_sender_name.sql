ALTER TABLE `email_templates` ADD `sender_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `quote_sends` ADD `from_name` text;--> statement-breakpoint
ALTER TABLE `quote_sends` ADD `from_address` text;--> statement-breakpoint
-- 6.5.0 Step 3: the mail server's From was one free text and may hold `Name <address>`. It becomes the
-- address alone and the name its own setting, so the mailbox shows what it showed before.
UPDATE `settings`
SET `value` = json_set(
	`value`,
	'$.config.fromName', trim(substr(json_extract(`value`, '$.config.from'), 1, instr(json_extract(`value`, '$.config.from'), '<') - 1)),
	'$.config.from', trim(substr(json_extract(`value`, '$.config.from'), instr(json_extract(`value`, '$.config.from'), '<') + 1, instr(json_extract(`value`, '$.config.from'), '>') - instr(json_extract(`value`, '$.config.from'), '<') - 1))
)
WHERE `key` = 'channel:email'
	AND json_extract(`value`, '$.config.from') LIKE '%<%>%'
	AND instr(json_extract(`value`, '$.config.from'), '>') > instr(json_extract(`value`, '$.config.from'), '<')
	AND trim(substr(json_extract(`value`, '$.config.from'), instr(json_extract(`value`, '$.config.from'), '<') + 1, instr(json_extract(`value`, '$.config.from'), '>') - instr(json_extract(`value`, '$.config.from'), '<') - 1)) <> '';--> statement-breakpoint
-- A quoted name loses its one pair of quotes and the backslashes before the quotes inside it, and is cut at 100.
UPDATE `settings`
SET `value` = json_set(
	`value`,
	'$.config.fromName',
	substr(trim(replace(
		CASE WHEN json_extract(`value`, '$.config.fromName') LIKE '"%"' AND length(json_extract(`value`, '$.config.fromName')) >= 2
			THEN substr(json_extract(`value`, '$.config.fromName'), 2, length(json_extract(`value`, '$.config.fromName')) - 2)
			ELSE json_extract(`value`, '$.config.fromName') END,
		'\', '')), 1, 100)
)
WHERE `key` = 'channel:email' AND json_extract(`value`, '$.config.fromName') IS NOT NULL;
