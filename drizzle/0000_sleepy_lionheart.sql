CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`trip` text NOT NULL,
	`version` integer NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`trip`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `trip_entries` ON `entries` (`trip`);--> statement-breakpoint
CREATE TABLE `groups` (
	`id` text PRIMARY KEY NOT NULL,
	`trip` text NOT NULL,
	`name` text NOT NULL,
	`parent` text NOT NULL,
	FOREIGN KEY (`trip`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `trip_groups` ON `groups` (`trip`);--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`trip` text NOT NULL,
	`account` text,
	`name` text NOT NULL,
	`budget` integer NOT NULL,
	`invite` text,
	`expires` integer,
	`preferences` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`trip`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_invite_unique` ON `members` (`invite`);--> statement-breakpoint
CREATE UNIQUE INDEX `account_trip` ON `members` (`account`,`trip`);--> statement-breakpoint
CREATE INDEX `trip_people` ON `members` (`trip`);--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`currency` text NOT NULL
);
