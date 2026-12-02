-- 6.4.0 Step 9: loading spools into printers is its own switch. Every role gets it where it has
-- Printers at Write or Manage (built in: Admin and Editor on, Viewer off, as core's BUILT_IN_RIGHTS).
UPDATE `roles` SET `permissions` = json_set(`permissions`, '$."printers.loadSpools"',
  json(iif(json_extract(`permissions`, '$.printers') IN ('write', 'manage'), 'true', 'false')));--> statement-breakpoint
-- A user with their own Printers override gets the same rule as an override, so everyone's switch
-- follows their Printers. The Admin role's users have everything, whatever they store.
UPDATE `users` SET `permissions` = json_set(`permissions`, '$."printers.loadSpools"',
  json(iif(json_extract(`permissions`, '$.printers') IN ('write', 'manage'), 'true', 'false')))
WHERE json_extract(`permissions`, '$.printers') IS NOT NULL
  AND `role_id` NOT IN (SELECT `id` FROM `roles` WHERE `built_in` = 'admin');
