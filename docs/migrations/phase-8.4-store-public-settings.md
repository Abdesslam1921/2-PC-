# Phase 8.4 — نقل `storePublicSettings` إلى عمود مخصص (معتمدة ومطبقة على قاعدة التطوير)

> **الحالة (2026-12-26):** وافق المالك على الهجرة كاملة (بما فيها عبارتا `UPDATE`) وطُبِّقت على قاعدة التطوير بعد نسخة احتياطية. أي قاعدة قائمة أخرى: خذ نسخة احتياطية أولًا ثم طبّق `pnpm db:migrate` وتحقق بالاستعلامات أدناه. قاعدة جديدة فارغة تُطبَّق تلقائيًا عبر `scripts/bootstrap-db.mjs`.

## التغيير

- عمود جديد: `stores.storePublicSettings` من نوع `text` (nullable، يحوي JSON لنفس بنية `StorePublicSettings`).
- الهجرة: `drizzle/0070_store_public_settings.sql` (+ snapshot `drizzle/meta/0070_snapshot.json` + قيد `_journal.json`).

## SQL الكامل للهجرة (كما في `drizzle/0070_store_public_settings.sql`)

```sql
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
```

## نسخ البيانات — فحص ما قبل/بعد

قبل التطبيق (قراءة فقط):

```sql
SELECT COUNT(*) AS stores_total,
	SUM(`aiStyleConfig` IS NOT NULL) AS legacy_nonnull,
	SUM(
		`aiStyleConfig` IS NOT NULL
		AND JSON_VALID(`aiStyleConfig`)
		AND JSON_CONTAINS_PATH(`aiStyleConfig`, 'one', '$.storePublicSettings')
	) AS rows_to_copy
FROM `stores`;
```

بعد التطبيق (تحقق):

```sql
SELECT COUNT(*) AS stores_total,
	SUM(`storePublicSettings` IS NOT NULL) AS rows_copied,
	SUM(`aiStyleConfig` LIKE '%storePublicSettings%') AS legacy_key_remaining
FROM `stores`;
```

معاينة الصفوف المرشحة قبل النقل:

```sql
SELECT `id`, `slug`, `name`,
	JSON_LENGTH(JSON_EXTRACT(`aiStyleConfig`, '$.storePublicSettings')) AS settings_keys,
	JSON_REMOVE(`aiStyleConfig`, '$.storePublicSettings') AS legacy_after
FROM `stores`
WHERE `aiStyleConfig` IS NOT NULL
	AND JSON_VALID(`aiStyleConfig`)
	AND JSON_CONTAINS_PATH(`aiStyleConfig`, 'one', '$.storePublicSettings')
ORDER BY `id`;
```

## التراجع (Rollback)

### 1) تراجع SQL (يعيد المفتاح إلى `aiStyleConfig` ثم يحذف العمود)

```sql
UPDATE `stores`
SET `aiStyleConfig` = JSON_SET(
	CASE
		WHEN `aiStyleConfig` IS NULL OR `aiStyleConfig` = '' OR NOT JSON_VALID(`aiStyleConfig`)
			THEN JSON_OBJECT()
		ELSE `aiStyleConfig`
	END,
	'$.storePublicSettings',
	CAST(`storePublicSettings` AS JSON)
)
WHERE `storePublicSettings` IS NOT NULL
	AND JSON_VALID(`storePublicSettings`);
--> statement-breakpoint
ALTER TABLE `stores` DROP COLUMN `storePublicSettings`;
--> statement-breakpoint
DELETE FROM `__drizzle_migrations`
WHERE `hash` = (
	SELECT `hash` FROM (
		SELECT `hash` FROM `__drizzle_migrations` ORDER BY `created_at` DESC LIMIT 1
	) AS `last_migration`
);
```

> السطر الأخير يحذف آخر صف في `__drizzle_migrations` فقط إذا كانت هذه آخر هجرة مطبقة. راجعه أولًا:
> `SELECT id, hash, created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 3;`

### 2) ترتيب التراجع الآمن

1. أوقف الخدمة (`systemctl stop abdou-store`).
2. أعِد الكود إلى الإصدار السابق (قبل commit 8.4 الذي يقرأ/يكتب العمود الجديد).
3. نفّذ SQL التراجع أعلاه (أو استرجاع النسخة الاحتياطية الكاملة).
4. شغّل الخدمة وتحقّق من `stores.getPublicSettings` و`/store/privacy`.

## فحص التطبيق الصحيح

- الهجرة تعمل على MySQL 8.0.13+ وTiDB (تستخدم `JSON_EXTRACT`/`JSON_VALID`/`JSON_CONTAINS_PATH`/`JSON_REMOVE`/`JSON_LENGTH`).
- الكود يقرأ `storePublicSettings` أولًا ثم يسقط إلى `aiStyleConfig` للتوافق المؤقت، ويكتب دائمًا في `storePublicSettings` فقط.
- `store-1` محمي: لا يُلمس (`stores/1/30001/90002/...` لم تُمس)؛ النسخ الاحتياطي قبل التطبيق إلزامي.
