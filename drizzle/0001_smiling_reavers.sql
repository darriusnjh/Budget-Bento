CREATE TABLE `profiles` (
	`account` text PRIMARY KEY NOT NULL,
	`photo` text NOT NULL,
	`version` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `groups` ADD `creator` text;--> statement-breakpoint
ALTER TABLE `groups` ADD `audience` text;--> statement-breakpoint
ALTER TABLE `groups` ADD `version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `trips` ADD `banner` text;