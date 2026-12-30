ALTER TABLE `trips` ADD `deletedAt` integer;--> statement-breakpoint
ALTER TABLE `trips` ADD `version` integer DEFAULT 1 NOT NULL;