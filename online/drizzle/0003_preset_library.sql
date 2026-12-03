CREATE TABLE `saved_presets` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`revision` integer NOT NULL,
	`operation` text NOT NULL,
	`payload` blob,
	PRIMARY KEY(`owner`, `id`)
);
