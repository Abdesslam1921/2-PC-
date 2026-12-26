# دليل النشر خطوة بخطوة — Phase 8.4

> **النطاق المعتمد:** متجر واحد على نطاق فرعي واحد `<slug>.<APP_BASE_DOMAIN>` بلا wildcard، MySQL 8 على نفس السيرفر، تخزين محلي في `file_storage/`، AI/Google/التسجيل العام مغلقة، البريد المعاملاتي مؤجل.
>
> **مهم:** migration نقل `storePublicSettings` (`drizzle/0070_store_public_settings.sql`) **مولّدة فقط ولم تُطبَّق**. لا تطبّقها على قاعدة قائمة قبل موافقة المالك الصريحة + نسخة احتياطية. التفاصيل في `docs/migrations/phase-8.4-store-public-settings.md`.

---

## 0) المتطلبات

- Ubuntu 22.04/24.04 LTS (أو توزيعة Linux حديثة) مع صلاحيات `sudo`.
- **Node.js 22 LTS أو 24**.
- **pnpm 10.4.1** عبر `corepack`.
- **MySQL 8.0.13+** (8.0 أو 8.4 LTS) على نفس السيرفر — MariaDB غير مدعوم.
- **Caddy 2** أو **nginx** + شهادة TLS (Let's Encrypt) — مثالان جاهزان في `deploy/`.
- `git`، `curl`، `openssl`، `rsync`، `openssh-client`، `gzip`، `tar`.
- سيرفر نسخ احتياطي خارجي يمكن الوصول إليه عبر SSH بمفتاح (لـ`BACKUP_REMOTE`).

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl rsync openssh-client gzip tar mysql-client
# Node.js 22 LTS (NodeSource):
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable
sudo corepack prepare pnpm@10.4.1 --activate
node -v && pnpm -v
```

## 1) المستخدم والمجلدات

```bash
sudo adduser --disabled-password --gecos "" abdou
sudo mkdir -p /opt/abdou-store /etc/abdou-store /var/backups/abdou-store /var/log/abdou-store
sudo chown -R abdou:abdou /opt/abdou-store /var/backups/abdou-store
sudo chown root:abdou /etc/abdou-store
sudo chmod 750 /etc/abdou-store /var/backups/abdou-store /var/log/abdou-store
sudo chmod 700 /var/backups/abdou-store
```

## 2) MySQL 8 (قاعدة فارغة + مستخدم التطبيق)

```bash
sudo apt install -y mysql-server
mysql --version          # يجب أن يكون 8.0.13+ أو 8.4.x
sudo mysql_secure_installation
```

أنشئ القاعدة والمستخدم من `sudo mysql` (استبدل كلمة السر بقيمة قوية، وعنوان `localhost` يمنع الاتصال الخارجي):

```sql
CREATE DATABASE `abdou_store` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'abdou_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON `abdou_store`.* TO 'abdou_app'@'localhost';
FLUSH PRIVILEGES;
```

- لا تمنح `abdou_app` صلاحيات عامة على السيرفر؛ فقط على قاعدة `abdou_store`.
- إن أردت أن ينشئ سكربت bootstrap القاعدة بنفسه، وفّر `MYSQL_ADMIN_URL` (مستخدم إداري محلي) ومرّر `--create-database`؛ وإلا فالإنشاء اليدوي أعلاه هو الافتراضي.
- تأكد أن `DATABASE_URL` يحتوي `?charset=utf8mb4` لضمان تخزين النصوص العربية الافتراضية في الهجرات بشكل صحيح.

## 3) جلب التطبيق والبناء

```bash
sudo -iu abdou
cd /opt/abdou-store
git clone <REPO_URL> .
git checkout <TAG_OR_COMMIT>   # مثلاً phase-8.4 أو main بعد الدفع
mkdir -p file_storage
pnpm install --frozen-lockfile
pnpm build
```

> إن كان المستودع خاصًا أضف مفتاح Deploy Key لحساب `abdou` أو انسخ الحزمة عبر `rsync` من جهاز البناء.

## 4) ملف البيئة `/etc/abdou-store/abdou-store.env`

```bash
sudo cp /opt/abdou-store/.env.example /etc/abdou-store/abdou-store.env
sudo chown root:abdou /etc/abdou-store/abdou-store.env
sudo chmod 640 /etc/abdou-store/abdou-store.env
sudo nano /etc/abdou-store/abdou-store.env
```

املأ القيم الإلزامية:

- `APP_BASE_DOMAIN=example.com` (المتجر سيكون على `https://<slug>.example.com`).
- `HOST=127.0.0.1` و`PORT=3000`.
- `DATABASE_URL=mysql://abdou_app:...@127.0.0.1:3306/abdou_store?charset=utf8mb4` (رمّز الرموز الخاصة في كلمة السر بـ `encodeURIComponent`).
- `TRUST_PROXY=1` (وكيل عكسي موثوق واحد على نفس السيرفر؛ `loopback` بديل أضيق إن كان الوكيل يتصل من `127.0.0.1`).
- `ALLOW_PUBLIC_REGISTRATION=false`، `GOOGLE_LOGIN_ENABLED=false`، `AI_FEATURES_ENABLED=false`.
- `CRON_SECRET` (≥16 حرفًا) عبر `openssl rand -hex 32`.
- ثلاثة مفاتيح مختلفة (≥32 بايت لكل واحد):
  ```bash
  openssl rand -base64 32   # JWT_SECRET
  openssl rand -base64 32   # SECRETS_ENCRYPTION_KEY
  openssl rand -base64 32   # MEDIA_SIGNING_KEY
  ```
- اترك `BUILT_IN_FORGE_API_URL` و`BUILT_IN_FORGE_API_KEY` **فارغين** لاستخدام `file_storage/` المحلي.
- لا تضع `OWNER_PASSWORD` في هذا الملف.

## 5) تهيئة القاعدة من الصفر (Migrations)

قبل الاتصال تحقق من توافق الهجرات مع MySQL 8 دون قاعدة:

```bash
sudo -iu abdou
cd /opt/abdou-store
node scripts/bootstrap-db.mjs --scan-only
```

ثم شغّل كل الهجرات على القاعدة الفارغة:

```bash
set -a; . /etc/abdou-store/abdou-store.env; set +a
node scripts/bootstrap-db.mjs
```

المخرجات المتوقعة: `server version: 8...` ثم `migrations applied` ثم `DONE migrations=71 tables=64` (63 جدول تطبيق + جدول `__drizzle_migrations`).

تحقق:

```bash
set -a; . /etc/abdou-store/abdou-store.env; set +a
node -e 'const m=require("mysql2/promise");(async()=>{const c=await m.createConnection(process.env.DATABASE_URL);const [r]=await c.query("SELECT COUNT(*) n FROM __drizzle_migrations");const [t]=await c.query("SELECT COUNT(*) n FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE=\"BASE TABLE\"");console.log({migrations:r[0].n,tables:t[0].n});await c.end();})()'
```

> **ترقية قاعدة قائمة إلى 8.4:** خذ نسخة احتياطية أولًا (`deploy/backup/backup.sh` أو `mysqldump`). بعد موافقة المالك على الهجرة طبّق `pnpm db:migrate` (أو `node scripts/bootstrap-db.mjs`) ثم نفّذ استعلامات التحقق في `docs/migrations/phase-8.4-store-public-settings.md`. لا تشغّل الهجرة على قاعدة قائمة دون موافقة.

## 6) إنشاء حساب المالك والمتجر (`create-owner`)

يعمل فقط على قاعدة فارغة (بعد الهجرات وقبل أي بيانات). جرّب dry-run أولًا، ثم `--apply` بكلمة سر تُقرأ من متغير بيئة دون أن تظهر في سطر الأوامر أو السجل:

```bash
sudo -iu abdou
cd /opt/abdou-store
set -a; . /etc/abdou-store/abdou-store.env; set +a

# 1) فحص فقط (بلا كتابة)
pnpm exec tsx scripts/create-owner.ts \
  --email owner@example.com \
  --name "اسم المالك" \
  --store-name "اسم المتجر" \
  --slug shop

# 2) التنفيذ الفعلي — كلمة السر من متغير بيئة (لا تضعها في السجل/الأوامر)
read -rsp "Owner password: " OWNER_PASSWORD; echo
export OWNER_PASSWORD
pnpm exec tsx scripts/create-owner.ts \
  --email owner@example.com \
  --name "اسم المالك" \
  --store-name "اسم المتجر" \
  --slug shop \
  --apply
unset OWNER_PASSWORD
```

المتوقع: مستخدم مالك واحد + متجر واحد + Modern v1 منشور + draft v1. إن كانت القاعدة غير فارغة سيرفض السكربت بأمان.

## 7) خدمة systemd

```bash
which node   # يجب أن يكون /usr/bin/node؛ عدّل ExecStart إن اختلف
sudo cp /opt/abdou-store/deploy/systemd/abdou-store.service /etc/systemd/system/abdou-store.service
sudo systemctl daemon-reload
sudo systemctl enable --now abdou-store
sudo systemctl status abdou-store --no-pager
sudo journalctl -u abdou-store -n 100 --no-pager
```

تحقق أن الخدمة تستمع على loopback فقط:

```bash
ss -ltnp | grep ':3000'
curl -fsSI http://127.0.0.1:3000/ | head -n 1
```

> ملاحظة: التطبيق يختار منفذًا تاليًا تلقائيًا إذا كان 3000 مشغولًا؛ تأكد من عدم وجود عملية أخرى على 3000 وإلا سيفشل الوكيل العكسي. غيّر `PORT` والوكيل معًا إن لزم.

## 8) DNS + HTTPS + الوكيل العكسي

1. أنشئ سجل DNS من نوع `A` (و`AAAA` إن وُجد IPv6) للنطاق الفرعي فقط: `shop.example.com → <SERVER_IP>`. لا حاجة إلى wildcard ولا إلى نطاق جذر.
2. افتح الجدار الناري للمنفذين 80 و443 فقط (MySQL 3306 يبقى محليًا):
   ```bash
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
3. اختر Caddy (الأبسط) **أو** nginx:

### الخيار أ) Caddy 2

```bash
# ثبّت Caddy حسب التوثيق الرسمي (Ubuntu repo)
sudo cp /opt/abdou-store/deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile   # استبدل shop.example.com و admin@example.com
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

ملف المثال يتضمن: HTTPS تلقائي، `request_body { max_size 150MB }` (لأن `products.create` يقبل جسمًا حتى 140MB)، وتمرير `Host` و`X-Forwarded-Proto` و`X-Forwarded-Host`. **`TRUST_PROXY=1` في بيئة التطبيق إلزامي** ليعرف Express أن الطلب HTTPS.

### الخيار ب) nginx

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp /opt/abdou-store/deploy/nginx.conf.example /etc/nginx/sites-available/abdou-store.conf
sudo nano /etc/nginx/sites-available/abdou-store.conf   # استبدل shop.example.com
sudo ln -s /etc/nginx/sites-available/abdou-store.conf /etc/nginx/sites-enabled/abdou-store.conf
sudo nginx -t
sudo certbot --nginx -d shop.example.com
sudo systemctl reload nginx
```

ملف المثال يتضمن `listen 443 ssl`، `client_max_body_size 150m`، وترويسات `X-Forwarded-*`، وتحويل HTTP→HTTPS. أعِد تشغيل التطبيق بعد أي تعديل على `TRUST_PROXY`:

```bash
sudo systemctl restart abdou-store
```

## 9) cron (جدولة + نسخ احتياطي)

### 9أ) جدولة المهام المحمية

```bash
sudo install -d -m 0750 -o root -g root /var/log/abdou-store
sudo cp /opt/abdou-store/deploy/crontab.example /etc/cron.d/abdou-store
sudo chmod 644 /etc/cron.d/abdou-store
sudo nano /etc/cron.d/abdou-store   # راجع المسارات وأزل التعليق عن metaAdsSync إن احتجته
```

- `forshipSync` كل 10 دقائق (مزامنة Ecotrack الداخلية تعمل كل 5 دقائق أيضًا؛ cron احتياطي آمن).
- `metaAdsSync` يتطلب `taskUid` خاصًا بحساب Meta (`meta_ad_accounts.scheduleCronTaskUid`) ولذلك هو معلّق مع placeholder.
- السكربت `deploy/cron/run-scheduled.sh` يقرأ `CRON_SECRET` من `/etc/abdou-store/abdou-store.env` ولا يطبعه.

### 9ب) النسخ الاحتياطي خارج السيرفر

جهّز مفتاح SSH لجذر السيرفر (أو مستخدم نسخ مخصص) واختبار الاتصال إلى سيرفر النسخ:

```bash
sudo ssh-keygen -t ed25519 -N "" -f /root/.ssh/id_ed25519
sudo ssh-copy-id backup@backup.example.com
sudo ssh backup@backup.example.com 'mkdir -p /srv/backups/abdou-store && test -w /srv/backups/abdou-store'
```

أنشئ ملف إعداد النسخ (root فقط):

```bash
sudo cp /opt/abdou-store/deploy/backup.env.example /etc/abdou-store/backup.env
sudo chown root:root /etc/abdou-store/backup.env
sudo chmod 600 /etc/abdou-store/backup.env
sudo nano /etc/abdou-store/backup.env   # BACKUP_REMOTE، BACKUP_RETENTION_DAYS...
```

شغّل نسخة أولى يدويًا:

```bash
sudo /opt/abdou-store/deploy/backup/backup.sh
sudo ssh backup@backup.example.com 'ls -la /srv/backups/abdou-store'
```

ما يرفع لكل نسخة (مجلد باسم UTC timestamp):

- `db-<stamp>.sql.gz` + `db-<stamp>.manifest.json` (أعداد صفوف الجداول وقت النسخ).
- `file_storage-<stamp>.tar.gz` + `storage-<stamp>.manifest.json` (عدد الملفات/البايتات).
- `SHA256SUMS` (يُتحقق منه عن بعد بعد `rsync`).

### 9ج) تمرين الاسترجاع الإلزامي

يتطلب مستخدم MySQL إداريًا محليًا لإنشاء/حذف قاعدة `restore_check_*` مؤقتة (يمرر في اللحظة فقط، لا يُحفظ):

```bash
sudo RESTORE_ADMIN_URL='mysql://root:ROOT_PASSWORD@127.0.0.1:3306/mysql' \
  /opt/abdou-store/deploy/backup/restore-drill.sh
```

لاختبار النسخة الموجودة **خارج السيرفر** فعليًا (يحاكي فقدان السيرفر):

```bash
sudo RESTORE_FROM_REMOTE=1 \
  RESTORE_ADMIN_URL='mysql://root:ROOT_PASSWORD@127.0.0.1:3306/mysql' \
  /opt/abdou-store/deploy/backup/restore-drill.sh <TIMESTAMP>
```

المتوقع في النهاية: `RESULT: RESTORE VERIFIED` ثم `RESTORE DRILL PASS: stamp=... database=verified file_storage=verified ...`. يُنصح بتمرين شهري + قبل/بعد كل migration. أي فشل checksum أو اختلاف عدد صفوف/ملفات يعني عدم اعتماد النسخة.

## 10) فحص ما بعد النشر

نفّذ من أي جهاز (استبدل النطاق):

```bash
# HTTPS + تحويل HTTP
curl -fsSI https://shop.example.com/ | head -n 5
curl -sSI http://shop.example.com/ | grep -iE 'HTTP/|location'

# الصفحات العامة وSEO
curl -fsS https://shop.example.com/robots.txt | head
curl -fsS https://shop.example.com/sitemap.xml | head -c 500; echo
curl -fsS https://shop.example.com/ | grep -oE 'sf-theme-active|sf-store-public|<title>[^<]+' | head
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/store/privacy
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/store/terms
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/store/returns

# نقطة cron محمية (بدون سر يجب أن تُرفض)
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://shop.example.com/api/scheduled/forshipSync   # المتوقع 403
```

فحوص الخادم:

```bash
sudo systemctl is-active abdou-store
sudo journalctl -u abdou-store -p err --since '15 min ago' --no-pager
sudo ls -ld /opt/abdou-store/file_storage /etc/abdou-store/abdou-store.env
ss -ltnp | grep ':3000'
```

فحوص القاعدة:

```bash
sudo mysql -u root -e "USE abdou_store;
  SELECT COUNT(*) AS migrations FROM __drizzle_migrations;
  SELECT COUNT(*) AS users FROM users;
  SELECT id, ownerId, name, slug, isActive FROM stores;
  SELECT COUNT(*) AS versions FROM storefront_versions;
  SELECT COUNT(*) AS drafts FROM storefront_drafts;"
```

المتوقع: `migrations=71` (على قاعدة أنشئت من الصفر بهذه النسخة)، `users=1`، متجر واحد نشط، `versions=1`، `drafts=1`.

فحوص المتصفح:

1. افتح `https://shop.example.com/login` وسجّل الدخول بحساب المالك.
2. تأكد أن اللوحة تفتح وتظهر بيانات المتجر، وأن الإعدادات ← «المتجر والقانونية» تعمل.
3. افتح `https://shop.example.com/` وتأكد من ظهور واجهة المتجر وصفحة منتج بعد إضافة منتج.
4. في أدوات المتصفح تأكد أن كوكي `session` يحمل `Secure; HttpOnly` (يتطلب `TRUST_PROXY` صحيحًا).
5. جرّب رفع صورة منتج للتأكد من الكتابة في `file_storage/`.

## 11) التراجع (Rollback)

### 11أ) تراجع التطبيق فقط

```bash
sudo -iu abdou
cd /opt/abdou-store
git checkout <PREVIOUS_TAG_OR_COMMIT>
pnpm install --frozen-lockfile
pnpm build
exit
sudo systemctl restart abdou-store
sudo systemctl status abdou-store --no-pager
```

### 11ب) تراجع هجرة 8.4 (SQL)

اتبع `docs/migrations/phase-8.4-store-public-settings.md`:

1. أوقف الخدمة: `sudo systemctl stop abdou-store`.
2. أعِد الكود إلى ما قبل 8.4 (لأن الإصدار الجديد يكتب في العمود الجديد).
3. نفّذ SQL التراجع (يعيد `storePublicSettings` إلى `aiStyleConfig` ثم يحذف العمود، ويحذف آخر صف في `__drizzle_migrations` إن كانت آخر هجرة مطبقة فقط).
4. شغّل الخدمة وتحقّق من الإعدادات العامة وصفحات `/store/privacy|terms|returns`.

### 11ج) تراجع كامل من نسخة احتياطية

```bash
# 1) أوقف الخدمة
sudo systemctl stop abdou-store

# 2) استرجع القاعدة (بعد إنشائها/إفراغها)
gunzip -c /var/backups/abdou-store/<STAMP>/db-<STAMP>.sql.gz | sudo mysql -u root abdou_store

# 3) استرجع الوسائط (احتفظ بالنسخة الحالية جانبًا أولًا)
sudo mv /opt/abdou-store/file_storage /opt/abdou-store/file_storage.before-restore
sudo tar -xzf /var/backups/abdou-store/<STAMP>/file_storage-<STAMP>.tar.gz -C /opt/abdou-store
sudo chown -R abdou:abdou /opt/abdou-store/file_storage

# 4) شغّل الخدمة وافحص
sudo systemctl start abdou-store
sudo systemctl status abdou-store --no-pager
```

> **مفاتيح `JWT_SECRET` و`SECRETS_ENCRYPTION_KEY` و`MEDIA_SIGNING_KEY` يجب أن تبقى نفسها عند استرجاع نسخة قديمة**؛ تغييرها يبطل الجلسات ويجعل الأسرار المشفرة القديمة غير قابلة للقراءة.

## 12) ملاحظات تشغيلية ومراجع

- **الترخيص والأمان:** لا تضع `CHANGE_ME` أو المفاتيح في git؛ `/etc/abdou-store/abdou-store.env` بصلاحية 640 و`backup.env` بصلاحية 600.
- **التخزين:** `file_storage/` مساحة دائمة على القرص؛ إن استُبدل السيرفر انسخها أو استرجعها من النسخة الاحتياطية. لا تضبط `BUILT_IN_FORGE_*`.
- **النسخ الاحتياطي يحتوي بيانات زبائن:** سيرفر النسخ يجب أن يكون موثوقًا، القرص مشفرًا، ومفتاح SSH مقيدًا.
- **الهجرات:** لا تطبّق migration 8.4 على قاعدة قائمة قبل الموافقة؛ بعد الموافقة خذ نسخة أولًا ثم طبّق وتحقّق.
- **العمليات:** `deploy/backup/backup.sh` و`restore-drill.sh` و`deploy/cron/run-scheduled.sh` تحتاج `chmod +x` بعد النسخ من Windows إن فقدت الصلاحية.
- **مراجع:** `.env.example`، `docs/migrations/phase-8.4-store-public-settings.md`، `docs/pre-launch-checklist.md`، `docs/phase8-progress.md`.
