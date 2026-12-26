ALTER TABLE `stores` ADD `storePublicSettings` text;
--> statement-breakpoint
UPDATE `stores`
SET `storePublicSettings` = CAST(JSON_EXTRACT(`aiStyleConfig`, '$.storePublicSettings') AS CHAR)
WHERE `aiStyleConfig` IS NOT NULL
	AND JSON_VALID(`aiStyleConfig`)
	AND JSON_CONTAINS_PATH(`aiStyleConfig`, 'one', '$.storePublicSettings');
--> statement-breakpoint
UPDATE `stores`
SET `aiStyleConfig` = CASE
	WHEN JSON_LENGTH(`aiStyleConfig`) <= 1 THEN NULL
	ELSE JSON_REMOVE(`aiStyleConfig`, '$.storePublicSettings')
END
WHERE `aiStyleConfig` IS NOT NULL
	AND JSON_VALID(`aiStyleConfig`)
	AND JSON_CONTAINS_PATH(`aiStyleConfig`, 'one', '$.storePublicSettings');
