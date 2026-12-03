ALTER TABLE `quotes` ADD `year` integer;--> statement-breakpoint
-- 6.4.0 Step 22: a quote goes by "<year>/<number>". Existing quotes keep their number, with the
-- year they were made in; their name, which goes away in 0161, moves to the top of their notes.
UPDATE `quotes` SET `year` = coalesce(
  CAST(strftime('%Y', `created_at`, 'localtime') AS integer),
  CAST(strftime('%Y', 'now', 'localtime') AS integer)
);--> statement-breakpoint
UPDATE `quotes` SET `notes` = CASE
  WHEN `notes` IS NULL OR trim(`notes`) = '' THEN `name`
  ELSE `name` || char(10) || char(10) || `notes`
END;
