-- 6.5.0 Step 12b: a line added by hand to a quote has a kind (production, labour or other), and a
-- quote has a tax on other. Lines saved before were priced as production; they become Other, and
-- the quote's tax on other starts as a copy of its production tax. The stored prices (`quote`) are
-- left as they are, so a quote shows what it said until its pricing is worked out again; there, a
-- manual line without a kind is still production. `updated_at` stays: the PDF is not made stale.
UPDATE `quotes` SET `form` = json_set(`form`, '$.overrides.manual', (
  SELECT json_group_array(json_set(m.`value`, '$.kind', 'other'))
  FROM (
    SELECT `value` FROM json_each(`quotes`.`form`, '$.overrides.manual') ORDER BY `key`
  ) m
))
WHERE json_valid(`form`)
  AND json_type(`form`, '$.overrides.manual') = 'array'
  AND json_array_length(`form`, '$.overrides.manual') > 0;--> statement-breakpoint
UPDATE `quotes` SET `form` = json_set(`form`, '$.taxes.other', json_extract(`form`, '$.taxes.production'))
WHERE json_valid(`form`)
  AND json_type(`form`, '$.taxes.production') = 'object'
  AND json_type(`form`, '$.taxes.other') IS NULL;
