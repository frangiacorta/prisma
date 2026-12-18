CREATE TABLE `moodboard_likes` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`saved` integer NOT NULL,
	`stamp` integer NOT NULL,
	`op` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
