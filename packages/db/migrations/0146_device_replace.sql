ALTER TABLE `devices` ADD `pending_setup` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `pairing_codes` ADD `replaces` integer DEFAULT false NOT NULL;