ALTER TABLE `quotes` ADD `status` text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE `quotes` ADD `status_at` text;--> statement-breakpoint
-- Backfill (6.5.0 Step 6c): a quote an order was made from is Accepted; else one past its Valid
-- until is Expired; else one sent by email is Sent; the rest stay Open. `status_at` stays null.
UPDATE `quotes` SET `status` = CASE
  WHEN EXISTS (SELECT 1 FROM `orders` o WHERE o.`quote_id` = `quotes`.`id`) THEN 'accepted'
  WHEN `valid_until` IS NOT NULL AND `valid_until` < date('now', 'localtime') THEN 'expired'
  WHEN EXISTS (SELECT 1 FROM `quote_sends` s WHERE s.`quote_id` = `quotes`.`id`) THEN 'sent'
  ELSE 'open'
END;
