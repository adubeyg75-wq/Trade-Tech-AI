CREATE TABLE `leads` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`company` text,
	`interest` text DEFAULT 'general' NOT NULL,
	`message` text,
	`preferred_date` text,
	`preferred_slot` text,
	`timezone` text,
	`consent` integer NOT NULL,
	`source_page` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `leads_created_idx` ON `leads` (`created_at`);--> statement-breakpoint
CREATE INDEX `leads_kind_status_idx` ON `leads` (`kind`,`status`);