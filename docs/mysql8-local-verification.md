# التحقق المحلي على MySQL 8 فارغ (Windows) — مُستبدل بالتحقق على VM

> **تحديث 2026-12-26 (قرار الاستضافة):** توقف التحقق المحلي على Windows؛ أصبح التحقق على MySQL 8 **يُدار على VM على Google Compute Engine** (MySQL 8 على نفس الـVM + نطاق مؤقت sslip.io) حسب `docs/deploy.md` الخطوة 7. يبقى هذا الملف مرجعًا اختياريًا للتشغيل المحلي إن أردت لاحقًا.

## 1) تثبيت MySQL 8 على Windows (اختر أحد الخيارين)

### الخيار أ) MySQL Installer (الأسهل)

1. نزّل **MySQL Installer for Windows** (MSI) من `https://dev.mysql.com/downloads/installer/`.
2. اختر **Server only** (MySQL Server 8.0.x أو 8.4 LTS) — ليس MariaDB.
3. اضبط كلمة سر `root` محلية قوية، وأبقِ المنفذ `3306` على `localhost`.
4. أكمل التثبيت وتأكد من الخدمة:
   ```powershell
   Get-Service -Name 'MySQL*'
   & "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" --version
   ```
5. أنشئ قاعدة اختبار باسم يحتوي `dev` (لأن `e2e` يرفض قواعد غير تطويرية):
   ```sql
   CREATE DATABASE abdou_store_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'abdou'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME_LOCAL_PASSWORD';
   GRANT ALL PRIVILEGES ON *.* TO 'abdou'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
   > منح `*.*` مقبول لحساب اختبار محلي فقط (لأن `create-owner-check` و`restore-check` ينشئان قواعد مؤقتة). لا تستعمل هذا الحساب في الإنتاج.

### الخيار ب) حزمة ZIP محمولة (بلا Installer)

```powershell
# 1) نزّل mysql-8.0.xx-winx64.zip (أو 8.4 LTS) وفك الضغط إلى C:\mysql\mysql8
# 2) تهيئة مجلد البيانات (مرة واحدة)
C:\mysql\mysql8\bin\mysqld --initialize-insecure --basedir=C:\mysql\mysql8 --datadir=C:\mysql\data --console
# 3) تشغيل الخادم (أو تثبيته كخدمة PowerShell بصلاحيات مدير)
C:\mysql\mysql8\bin\mysqld --basedir=C:\mysql\mysql8 --datadir=C:\mysql\data --port=3306 --console
# 4) في نافذة أخرى: إنشاء القاعدة/المستخدم (root بلا كلمة سر بعد initialize-insecure)
C:\mysql\mysql8\bin\mysql -u root -e "CREATE DATABASE abdou_store_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE USER 'abdou'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME_LOCAL_PASSWORD'; GRANT ALL PRIVILEGES ON *.* TO 'abdou'@'127.0.0.1'; FLUSH PRIVILEGES;"
```

> بديل: `wsl --install` ثم تثبيت `mysql-server` داخل Ubuntu، لكن WSL غير مثبت حاليًا ويتطلب إعادة تشغيل وصلاحيات مدير.

## 2) بناء القاعدة من الصفر والتأكد أن migrations وحدها تكفي

```powershell
cd C:\dev\abdou-store-main
$env:DATABASE_URL = 'mysql://abdou:CHANGE_ME_LOCAL_PASSWORD@127.0.0.1:3306/abdou_store_dev?charset=utf8mb4'
$env:APP_BASE_DOMAIN = 'localtest.me'
node scripts/bootstrap-db.mjs --scan-only
node scripts/bootstrap-db.mjs
```

المتوقع: `server version: 8...` ثم `migrations applied` ثم `DONE migrations=71 tables=64`. إذا فشلت أي هجرة على MySQL 8 فصحّحها/أضف bootstrap ثم أعد إنشاء القاعدة (`DROP DATABASE abdou_store_dev; CREATE DATABASE ...`) قبل إعادة المحاولة.

## 3) تشغيل الاختبارات وe2e والسكربتات الحية

```powershell
# الاختبارات (لا تعتمد على DB فعليًا لكن شغّلها بعد أي إصلاح)
pnpm test
pnpm check
pnpm build

# e2e (يستخدم DATABASE_URL الحالي؛ يجب أن يحتوي اسم القاعدة على dev)
pnpm e2e

# السكربتات الحية (تقرأ DATABASE_URL من البيئة أولًا)
pnpm exec tsx scripts/create-owner-check.ts
pnpm exec tsx scripts/create-owner.ts --email owner@example.com --store-name "Test Store" --slug teststore
# create-owner الفعلي يحتاج كلمة سر عبر OWNER_PASSWORD أو --password-stdin --apply على قاعدة فارغة

pnpm exec tsx scripts/seo-check.ts
pnpm exec tsx scripts/public-payload-check.ts
pnpm exec tsx scripts/storefront-empty-store-check.ts
pnpm exec tsx scripts/storefront-versions-check.ts
pnpm exec tsx scripts/storefront-concurrency-check.ts
pnpm exec tsx scripts/orders-concurrency-check.ts
pnpm exec tsx scripts/checkout-pricing-check.ts
pnpm exec tsx scripts/digital-file-preserve-check.ts
pnpm exec tsx scripts/call-center-flush-check.ts
pnpm exec tsx scripts/storefront-snapshots-audit.ts
pnpm exec tsx scripts/storefront-legacy-migrate.ts
pnpm exec tsx scripts/abandoned-cleanup-report.ts
pnpm exec tsx scripts/storefront-retention-report.ts
```

> ملاحظة: بعد نجاح هذه الجولة على MySQL 8، خذ نسخة احتياطية ثم اختبر `docs/migrations/phase-8.4-store-public-settings.md` (النسخ والتراجع) على قاعدة اختبار قبل أي تطبيق إنتاجي.

## 4) تنظيف

```sql
DROP DATABASE IF EXISTS abdou_store_dev;
```

ولا تترك `DATABASE_URL` المحلي في `.env` الحقيقي؛ استخدم متغيرات جلسة PowerShell أو ملف `.env.mysql8` غير متتبَّع.
