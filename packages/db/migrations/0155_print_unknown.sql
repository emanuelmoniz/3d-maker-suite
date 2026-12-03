PRAGMA foreign_keys=OFF;--> statement-breakpoint
-- As in 0101: dropping `alerts` cascades to `alert_states`, so the per-user states are kept aside.
CREATE TABLE `__keep_alert_states` AS SELECT * FROM `alert_states`;--> statement-breakpoint
CREATE TABLE `__new_alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`severity` text NOT NULL,
	`module` text NOT NULL,
	`task` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`context` text DEFAULT '{}' NOT NULL,
	`detail` text,
	`created_at` text NOT NULL,
	`read_at` text,
	`notified_at` text,
	`snoozed_until` text,
	`dismissed_at` text,
	`resolved_at` text,
	`updated_at` text,
	CONSTRAINT "alerts_kind_ck" CHECK("__new_alerts"."kind" IN ('maintenance_due', 'spool_low', 'spool_no_price', 'spool_no_open_date', 'warranty_ending', 'sync_pending', 'sync_success', 'sync_error', 'slice_setup_changed', 'slice_failed', 'update_available', 'slicer_update', 'slicer_reinstall_failed', 'connector_outdated', 'hub_conflict', 'hub_mass_delete', 'preset_conflict', 'preset_skipped', 'preset_held', 'print_finished', 'print_failed', 'print_cancelled', 'print_unknown', 'printer_offline', 'printer_unreachable', 'filament_review', 'accessory_found')),
	CONSTRAINT "alerts_severity_ck" CHECK("__new_alerts"."severity" IN ('error', 'warning', 'success')),
	CONSTRAINT "alerts_module_ck" CHECK("__new_alerts"."module" IN ('filament', 'maintenance', 'printers', 'integrations', 'projects', 'system', 'hub'))
);
--> statement-breakpoint
INSERT INTO `__new_alerts`("id", "kind", "severity", "module", "task", "entity_type", "entity_id", "context", "detail", "created_at", "read_at", "notified_at", "snoozed_until", "dismissed_at", "resolved_at", "updated_at") SELECT "id", "kind", "severity", "module", "task", "entity_type", "entity_id", "context", "detail", "created_at", "read_at", "notified_at", "snoozed_until", "dismissed_at", "resolved_at", "updated_at" FROM `alerts`;--> statement-breakpoint
DROP TABLE `alerts`;--> statement-breakpoint
ALTER TABLE `__new_alerts` RENAME TO `alerts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `alerts_open_uq` ON `alerts` (`kind`,`entity_type`,`entity_id`) WHERE "alerts"."resolved_at" IS NULL;--> statement-breakpoint
INSERT INTO `alert_states`("alert_id", "user_id", "read_at", "snoozed_until", "dismissed_at", "updated_at", "notified_at") SELECT "alert_id", "user_id", "read_at", "snoozed_until", "dismissed_at", "updated_at", "notified_at" FROM `__keep_alert_states`;--> statement-breakpoint
DROP TABLE `__keep_alert_states`;--> statement-breakpoint
-- The Admin role gets the new kind as notify, as 0088 gave it every kind (6.4.0 Step 15d).
UPDATE `roles` SET `alert_kinds` = json_set(`alert_kinds`, '$.print_unknown', 'notify')
WHERE `built_in` = 'admin';--> statement-breakpoint
-- The migrator runs in a transaction, where `foreign_keys=OFF` does nothing: dropping `prints`
-- would cascade to every filament usage, so they are kept aside too.
CREATE TABLE `__keep_usages` AS SELECT * FROM `print_filament_usages`;--> statement-breakpoint
CREATE TABLE `__new_prints` (
	`id` text PRIMARY KEY NOT NULL,
	`printer_id` text NOT NULL,
	`project_id` text,
	`no_project` integer DEFAULT false NOT NULL,
	`order_id` text,
	`number` integer,
	`machine_preset_id` text,
	`title` text NOT NULL,
	`plate` integer,
	`started_at` text NOT NULL,
	`duration_sec` integer,
	`duration_estimated` integer DEFAULT false NOT NULL,
	`outcome` text NOT NULL,
	`failure_reason` text,
	`notes` text,
	`energy_wh` real,
	`energy_source` text,
	`cost_snapshot` text,
	`source_url` text,
	`peer_id` text,
	`archived_at` text,
	`origin` text DEFAULT 'manual' NOT NULL,
	`integration_id` text,
	`external_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`printer_id`) REFERENCES `printers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`machine_preset_id`) REFERENCES `machine_presets`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`integration_id`) REFERENCES `integrations`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "prints_origin_ck" CHECK("__new_prints"."origin" IN ('manual', 'integration')),
	CONSTRAINT "prints_outcome_ck" CHECK("__new_prints"."outcome" IN ('success', 'failed', 'cancelled', 'unknown')),
	CONSTRAINT "prints_failure_reason_ck" CHECK("__new_prints"."outcome" <> 'success' OR "__new_prints"."failure_reason" IS NULL),
	CONSTRAINT "prints_energy_source_ck" CHECK("__new_prints"."energy_source" IN ('estimated', 'measured')),
	CONSTRAINT "prints_energy_pair_ck" CHECK(("__new_prints"."energy_wh" IS NULL) = ("__new_prints"."energy_source" IS NULL))
);
--> statement-breakpoint
INSERT INTO `__new_prints`("id", "printer_id", "project_id", "no_project", "order_id", "number", "machine_preset_id", "title", "plate", "started_at", "duration_sec", "duration_estimated", "outcome", "failure_reason", "notes", "energy_wh", "energy_source", "cost_snapshot", "source_url", "peer_id", "archived_at", "origin", "integration_id", "external_id", "created_at", "updated_at") SELECT "id", "printer_id", "project_id", "no_project", "order_id", "number", "machine_preset_id", "title", "plate", "started_at", "duration_sec", "duration_estimated", "outcome", "failure_reason", "notes", "energy_wh", "energy_source", "cost_snapshot", "source_url", "peer_id", "archived_at", "origin", "integration_id", "external_id", "created_at", "updated_at" FROM `prints`;--> statement-breakpoint
DROP TABLE `prints`;--> statement-breakpoint
ALTER TABLE `__new_prints` RENAME TO `prints`;--> statement-breakpoint
CREATE INDEX `prints_started_idx` ON `prints` (`started_at`);--> statement-breakpoint
CREATE INDEX `prints_printer_started_idx` ON `prints` (`printer_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `prints_project_idx` ON `prints` (`project_id`);--> statement-breakpoint
CREATE INDEX `prints_order_idx` ON `prints` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `prints_external_uq` ON `prints` (`integration_id`,`external_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `prints_number_uq` ON `prints` (`number`);--> statement-breakpoint
INSERT INTO `print_filament_usages` SELECT * FROM `__keep_usages`;--> statement-breakpoint
DROP TABLE `__keep_usages`;--> statement-breakpoint
-- Dropped with the table (0041).
CREATE TRIGGER `prints_taggings_cleanup` AFTER DELETE ON `prints` BEGIN
	DELETE FROM `taggings` WHERE `entity_type` = 'print' AND `entity_id` = OLD.`id`;
END;