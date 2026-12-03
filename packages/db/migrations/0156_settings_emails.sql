-- 6.4.0 Step 19: the SMTP server and the email templates are their own switch (Settings → Emails).
-- Whoever set up the mail server under Alerts settings keeps it: every role gets Alerts settings' value.
UPDATE `roles` SET `permissions` = json_set(`permissions`, '$."settings.emails"',
  json(iif(json_extract(`permissions`, '$."settings.alerts"'), 'true', 'false')));--> statement-breakpoint
-- A user with their own Alerts settings override gets the same as an override. The Admin role's
-- users have everything, whatever they store.
UPDATE `users` SET `permissions` = json_set(`permissions`, '$."settings.emails"',
  json(iif(json_extract(`permissions`, '$."settings.alerts"'), 'true', 'false')))
WHERE json_extract(`permissions`, '$."settings.alerts"') IS NOT NULL
  AND `role_id` NOT IN (SELECT `id` FROM `roles` WHERE `built_in` = 'admin');
