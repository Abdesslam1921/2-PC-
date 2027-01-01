CREATE TABLE `addons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`name_ar` varchar(160) NOT NULL,
	`name_en` varchar(160),
	`name_fr` varchar(160),
	`description_ar` text,
	`description_en` text,
	`description_fr` text,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`price_monthly` decimal(12,2) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `addons_id` PRIMARY KEY(`id`),
	CONSTRAINT `addons_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actor_id` int,
	`actor_role` varchar(32) NOT NULL,
	`action` varchar(64) NOT NULL,
	`target_type` varchar(64) NOT NULL,
	`target_id` int,
	`before_json` json,
	`after_json` json,
	`reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gold_boxes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`name_ar` varchar(160) NOT NULL,
	`name_en` varchar(160),
	`name_fr` varchar(160),
	`description_ar` text,
	`description_en` text,
	`description_fr` text,
	`gold_count` int NOT NULL,
	`price` decimal(12,2) NOT NULL,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `gold_boxes_id` PRIMARY KEY(`id`),
	CONSTRAINT `gold_boxes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `gold_ledger` (
	`id` int AUTO_INCREMENT NOT NULL,
	`owner_id` int NOT NULL,
	`type` enum('plan','purchased','manual') NOT NULL,
	`amount` int NOT NULL,
	`source` varchar(64) NOT NULL,
	`subscription_id` int,
	`payment_request_id` int,
	`skill_execution_ref` varchar(128),
	`expires_at` timestamp,
	`reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `gold_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_receipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`payment_request_id` int NOT NULL,
	`file_key` varchar(1024) NOT NULL,
	`declared_amount` decimal(12,2) NOT NULL,
	`transfer_date` timestamp,
	`transaction_ref` varchar(128),
	`review_status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`uploaded_by` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_receipts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_request_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`payment_request_id` int NOT NULL,
	`item_type` enum('subscription','renewal','upgrade','addon','gold') NOT NULL,
	`reference` varchar(128),
	`description_ar` text,
	`description_en` text,
	`description_fr` text,
	`quantity` int NOT NULL DEFAULT 1,
	`amount_dzd` decimal(12,2) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_request_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(64) NOT NULL,
	`owner_id` int NOT NULL,
	`type` enum('subscription','renewal','upgrade','addon','gold','combined') NOT NULL,
	`status` enum('pending_payment','awaiting_review','approved','rejected','expired','cancelled') NOT NULL DEFAULT 'pending_payment',
	`amount_dzd` decimal(12,2) NOT NULL,
	`expires_at` timestamp,
	`rejection_reason_code` varchar(64),
	`rejection_note` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`approved_at` timestamp,
	`rejected_at` timestamp,
	`reviewed_by` int,
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `payment_requests_reference_unique` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`name_ar` varchar(160) NOT NULL,
	`name_en` varchar(160),
	`name_fr` varchar(160),
	`description_ar` text,
	`description_en` text,
	`description_fr` text,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`price_monthly` decimal(12,2),
	`price_yearly` decimal(12,2),
	`duration_days` int,
	`max_stores` int,
	`max_visible_products` int,
	`max_visible_orders_per_month` int,
	`max_landing_pages` int,
	`plan_gold` int,
	`max_templates` int,
	`max_delivery_accounts` int,
	`max_pixels` int,
	`max_confirmation_accounts` int,
	`max_custom_domains` int,
	`features` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `plans_id` PRIMARY KEY(`id`),
	CONSTRAINT `plans_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `subscription_addons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subscription_id` int NOT NULL,
	`addon_id` int NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`status` enum('active','frozen','expired') NOT NULL DEFAULT 'active',
	`starts_at` timestamp NOT NULL DEFAULT (now()),
	`ends_at` timestamp,
	`payment_request_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subscription_addons_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`owner_id` int NOT NULL,
	`plan_id` int NOT NULL,
	`status` enum('draft','trialing','active','grace','expired','cancelled','suspended') NOT NULL DEFAULT 'draft',
	`current_period_start` timestamp,
	`current_period_end` timestamp,
	`trial_start_at` timestamp,
	`trial_end_at` timestamp,
	`grace_end_at` timestamp,
	`scheduled_plan_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('merchant','super_admin','user','admin') NOT NULL DEFAULT 'merchant';--> statement-breakpoint
ALTER TABLE `stores` ADD `store_locale` enum('ar','en','fr') DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE `stores` ADD `store_status` enum('draft','active','suspended','archived') DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `preferred_locale` enum('ar','en','fr') DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `onboarding_status` enum('not_started','in_progress','completed') DEFAULT 'not_started' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `current_step` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `phone` varchar(40);--> statement-breakpoint
ALTER TABLE `users` ADD `activity_code` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `selected_plan_code` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `trial_used` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `trial_used_at` timestamp;--> statement-breakpoint
CREATE INDEX `addons_status_idx` ON `addons` (`status`);--> statement-breakpoint
CREATE INDEX `audit_logs_actor_idx` ON `audit_logs` (`actor_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_action_idx` ON `audit_logs` (`action`);--> statement-breakpoint
CREATE INDEX `audit_logs_target_idx` ON `audit_logs` (`target_type`,`target_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_created_at_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `gold_boxes_status_idx` ON `gold_boxes` (`status`);--> statement-breakpoint
CREATE INDEX `gold_ledger_owner_idx` ON `gold_ledger` (`owner_id`);--> statement-breakpoint
CREATE INDEX `gold_ledger_type_idx` ON `gold_ledger` (`type`);--> statement-breakpoint
CREATE INDEX `gold_ledger_expires_at_idx` ON `gold_ledger` (`expires_at`);--> statement-breakpoint
CREATE INDEX `gold_ledger_subscription_idx` ON `gold_ledger` (`subscription_id`);--> statement-breakpoint
CREATE INDEX `gold_ledger_payment_request_idx` ON `gold_ledger` (`payment_request_id`);--> statement-breakpoint
CREATE INDEX `payment_receipts_request_idx` ON `payment_receipts` (`payment_request_id`);--> statement-breakpoint
CREATE INDEX `payment_receipts_review_status_idx` ON `payment_receipts` (`review_status`);--> statement-breakpoint
CREATE INDEX `payment_request_items_request_idx` ON `payment_request_items` (`payment_request_id`);--> statement-breakpoint
CREATE INDEX `payment_requests_owner_idx` ON `payment_requests` (`owner_id`);--> statement-breakpoint
CREATE INDEX `payment_requests_status_idx` ON `payment_requests` (`status`);--> statement-breakpoint
CREATE INDEX `payment_requests_type_idx` ON `payment_requests` (`type`);--> statement-breakpoint
CREATE INDEX `plans_status_idx` ON `plans` (`status`);--> statement-breakpoint
CREATE INDEX `subscription_addons_subscription_idx` ON `subscription_addons` (`subscription_id`);--> statement-breakpoint
CREATE INDEX `subscription_addons_addon_idx` ON `subscription_addons` (`addon_id`);--> statement-breakpoint
CREATE INDEX `subscription_addons_payment_request_idx` ON `subscription_addons` (`payment_request_id`);--> statement-breakpoint
CREATE INDEX `subscriptions_owner_idx` ON `subscriptions` (`owner_id`);--> statement-breakpoint
CREATE INDEX `subscriptions_plan_idx` ON `subscriptions` (`plan_id`);--> statement-breakpoint
CREATE INDEX `subscriptions_status_idx` ON `subscriptions` (`status`);--> statement-breakpoint
UPDATE `stores`
SET `store_status` = CASE
	WHEN `isActive` = 1 THEN 'active'
	ELSE 'draft'
END;--> statement-breakpoint
UPDATE `stores`
SET `store_locale` = CASE
	WHEN LOWER(`language`) LIKE 'fr%' THEN 'fr'
	WHEN LOWER(`language`) LIKE 'en%' THEN 'en'
	ELSE 'ar'
END;--> statement-breakpoint
UPDATE `users`
SET `onboarding_status` = 'completed'
WHERE EXISTS (
	SELECT 1 FROM `stores` WHERE `stores`.`ownerId` = `users`.`id`
);