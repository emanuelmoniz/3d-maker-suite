-- 6.4.0 Step 22: a number is unique in its year, and a quote has no name (0160 moved it to the notes).
-- No table rebuild: dropping `quotes` in the migrator's transaction would empty `quote_projects`.
DROP INDEX `quotes_number_uq`;--> statement-breakpoint
CREATE UNIQUE INDEX `quotes_year_number_uq` ON `quotes` (`year`,`number`);--> statement-breakpoint
ALTER TABLE `quotes` DROP COLUMN `name`;