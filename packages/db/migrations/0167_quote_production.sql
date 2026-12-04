-- 6.4.0-alpha.5: a saved quote holds `quote.production` (the cost by project, Step 20); quotes saved
-- before lack it, and the API can't send them without it. Empty is what an older quote means.
UPDATE `quotes` SET `quote` = json_set(`quote`, '$.production', json('[]'))
WHERE json_type(`quote`, '$.production') IS NULL;
