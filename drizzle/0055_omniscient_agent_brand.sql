ALTER TABLE `store_products` ADD COLUMN `upsellProductId` int;--> statement-breakpoint
ALTER TABLE `store_products` ADD COLUMN `upsellPrice` decimal(12,2);--> statement-breakpoint
ALTER TABLE `store_products` ADD COLUMN `upsellDiscountAmount` decimal(12,2);--> statement-breakpoint
ALTER TABLE `store_products` ADD COLUMN `upsellDiscountPercent` int;