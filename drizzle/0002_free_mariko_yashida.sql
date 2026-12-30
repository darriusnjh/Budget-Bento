CREATE TABLE `expeditions` (
	`id` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`name` text NOT NULL,
	`budget` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `account_expeditions` ON `expeditions` (`account`);--> statement-breakpoint
ALTER TABLE `members` ADD `expedition` text REFERENCES expeditions(id) ON DELETE SET NULL;