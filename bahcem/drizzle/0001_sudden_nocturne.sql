CREATE TABLE `garden_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(140) NOT NULL,
	`plantName` varchar(100),
	`entryDate` varchar(10) NOT NULL,
	`note` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `garden_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `garden_expenses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(140) NOT NULL,
	`category` enum('fidan','tohum','toprak','sulama','alet','ilaclama','diger') NOT NULL DEFAULT 'diger',
	`amount` decimal(10,2) NOT NULL,
	`expenseDate` varchar(10) NOT NULL,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `garden_expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `garden_photos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`storageKey` varchar(512) NOT NULL,
	`caption` varchar(180),
	`plantName` varchar(100),
	`photoDate` varchar(10) NOT NULL,
	`isArchived` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `garden_photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `garden_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(140) NOT NULL,
	`kind` enum('sulama','gubreleme','budama','ilaclama','ekim','hasat','diger') NOT NULL DEFAULT 'diger',
	`dueDate` varchar(10) NOT NULL,
	`note` text,
	`completed` boolean NOT NULL DEFAULT false,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `garden_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `garden_entries` ADD CONSTRAINT `garden_entries_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `garden_expenses` ADD CONSTRAINT `garden_expenses_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `garden_photos` ADD CONSTRAINT `garden_photos_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `garden_tasks` ADD CONSTRAINT `garden_tasks_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `garden_entries_owner_date_idx` ON `garden_entries` (`userId`,`entryDate`);--> statement-breakpoint
CREATE INDEX `garden_expenses_owner_date_idx` ON `garden_expenses` (`userId`,`expenseDate`);--> statement-breakpoint
CREATE INDEX `garden_photos_owner_date_idx` ON `garden_photos` (`userId`,`photoDate`);--> statement-breakpoint
CREATE INDEX `garden_tasks_owner_date_idx` ON `garden_tasks` (`userId`,`dueDate`);