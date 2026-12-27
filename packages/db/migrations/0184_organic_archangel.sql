CREATE TABLE `ai_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`protocol` text NOT NULL,
	`base_url` text NOT NULL,
	`model` text NOT NULL,
	`reads_images` integer DEFAULT false NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`secrets` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "ai_connections_protocol_ck" CHECK("ai_connections"."protocol" IN ('openai', 'anthropic'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_connections_default_uq` ON `ai_connections` (`is_default`) WHERE "ai_connections"."is_default" = 1;--> statement-breakpoint
-- 6.9.0 Step 1b (ADR-0031): setting the AI connections up and using them. A cloud call costs money,
-- so only the built-in Admin role has both; an admin gives `ai.use` to others.
UPDATE `roles` SET `permissions` = json_set(`permissions`,
  '$."settings.ai"', json(iif(`built_in` = 'admin', 'true', 'false')),
  '$."ai.use"', json(iif(`built_in` = 'admin', 'true', 'false')));
