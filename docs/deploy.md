# دليل النشر خطوة بخطوة — Phase 8.4 (Google Compute Engine + MySQL 8 + sslip.io)

> **قرار الاستضافة المعتمد:** VM واحدة على **Google Compute Engine (تجربة مجانية)**، **IP خارجي ثابت**، **MySQL 8 على نفس الـVM**، تخزين محلي في `file_storage/`، ونطاق مؤقت من **sslip.io** (بلا wildcard وبلا شراء نطاق).
>
> **مثال النطاق:** إذا كان الـIP الثابت `34.1.2.3` والـslug هو `shop` فالعنوان المؤقت هو `https://shop.34-1-2-3.sslip.io` (sslip.io يحوّل الشرطات في الـIP إلى نقاط ويوجّه النطاق الفرعي تلقائيًا إلى نفس الـIP).
>
> **حالة هجرة 8.4:** `drizzle/0070_store_public_settings.sql` **معتمدة ومطبقة على قاعدة التطوير** (2026-12-26). على VM جديدة تُطبَّق تلقائيًا عبر `node scripts/bootstrap-db.mjs`؛ على أي قاعدة قائمة: نسخة احتياطية أولًا ثم `pnpm db:migrate` ثم التحقق من `docs/migrations/phase-8.4-store-public-settings.md`.
>
> **التحقق على MySQL 8 يتم على هذه الـVM** (قاعدة `abdou_store_dev` مؤقتة) قبل إنشاء قاعدة الإنتاج و`create-owner` — الخطوة 7 أدناه.

---

## 0) إنشاء VM على Compute Engine + IP ثابت + Firewall

### المتطلبات
- حساب Google Cloud مع تفعيل **التجربة المجانية** (رصيد 300$ / 90 يومًا عادة) وربط الفوترة.
- `gcloud` CLI على جهازك (أو Cloud Shell من المتصفح — الأسهل ولا يحتاج تثبيتًا).

### الخيار أ) عبر `gcloud` / Cloud Shell

```bash
gcloud auth login
gcloud config set project <PROJECT_ID>
gcloud services enable compute.googleapis.com

# 1) احجز IP خارجي ثابت (Static) في نفس منطقة الـVM
gcloud compute addresses create abdou-store-ip --region=<REGION>
gcloud compute addresses describe abdou-store-ip --region=<REGION> \
  --format='get(address)'
# سجّل القيمة الناتجة: هي <IP> (مثال 34.1.2.3)

# 2) أنشئ الـVM (Ubuntu 24.04 LTS + قرص 30GB)
#    ملاحظة التجربة المجانية: e2-micro مجاني دائمًا في مناطق محدودة وقد يضيق
#    عند البناء/تشغيل MySQL؛ e2-medium (2GB RAM) مناسب ومغطى برصيد التجربة.
gcloud compute instances create abdou-store-vm \
  --zone=<ZONE> \
  --machine-type=e2-medium \
  --image-family=ubuntu-2404-lts-amd64 \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-balanced \
  --address=abdou-store-ip \
  --tags=abdou-store-web

# 3) Firewall: اسمح فقط بـ 80 و443 للعالم (22 عبر IAP/SSH الافتراضي)
#    لا تفتح 3306 (MySQL) ولا 3000 (Node) للإنترنت إطلاقًا.
gcloud compute firewall-rules create abdou-store-allow-web \
  --allow=tcp:80,tcp:443 \
  --target-tags=abdou-store-web \
  --source-ranges=0.0.0.0/0

# 4) ادخل على الـVM
gcloud compute ssh abdou-store-vm --zone=<ZONE>
```

### الخيار ب) عبر Console
1. **Compute Engine → IP addresses → Reserve external static IP** (IPv4، نفس region).
2. **Compute Engine → VM instances → Create instance**: Ubuntu 24.04 LTS، e2-medium، 30GB، اختر الـIP الثابت، وأضف tag شبكة `abdou-store-web`.
3. **VPC network → Firewall → Create firewall rule**: TCP 80,443، target tag `abdou-store-web`، source `0.0.0.0/0`.
4. SSH من زر **SSH** في Console.

> إن أردت `ufw` داخل الـVM أيضًا: اسمح بـ`OpenSSH` و80/443 فقط. تأكد أن `ss -ltnp` يُظهر MySQL وNode على loopback فقط لاحقًا.

## 1) النطاق المؤقت عبر sslip.io

بعد معرفة `<IP>` الثابت حوّله إلى صيغة شرطات: `34.1.2.3` → `34-1-2-3`.

- اختر slug للمتجر، مثل `shop`.
- النطاق النهائي: `shop.34-1-2-3.sslip.io` (أي `APP_BASE_DOMAIN=34-1-2-3.sslip.io`).
- تحقق من الحلّ من جهازك (بعد فتح 80/443):
  ```bash
  dig +short shop.34-1-2-3.sslip.io
  # يجب أن يطبع <IP>
  ```
- لا تحتاج سجل DNS عند مزوّد نطاق ولا شهادة wildcard: شهادة Let's Encrypt العادية للنطاق الفرعي تكفي (Caddy أو certbot).
- النطاق **مؤقت** للاختبار/الإطلاق الأولي؛ عند شراء نطاق دائم غيّر `APP_BASE_DOMAIN` واسم المضيف في Caddy/nginx وأعد إصدار الشهادة (لا حاجة لتغيير الكود).

## 2) تجهيز الـVM (الحزم + Node + المستخدم)

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl rsync openssh-client gzip tar mysql-client dnsutils

# Node.js 22 LTS عبر NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable
sudo corepack prepare pnpm@10.4.1 --activate
node -v && pnpm -v

# مستخدم ومجلدات التطبيق
sudo adduser --disabled-password --gecos "" abdou
sudo mkdir -p /opt/abdou-store /etc/abdou-store /var/backups/abdou-store /var/log/abdou-store
sudo chown -R abdou:abdou /opt/abdou-store /var/backups/abdou-store
sudo chown root:abdou /etc/abdou-store
sudo chmod 750 /etc/abdou-store /var/backups/abdou-store /var/log/abdou-store
sudo chmod 700 /var/backups/abdou-store
```

## 3) MySQL 8 على نفس الـVM

```bash
sudo apt install -y mysql-server
mysql --version          # يجب أن يكون 8.0.13+ أو 8.4.x — MariaDB غير مدعوم
sudo mysql_secure_installation
```

من `sudo mysql` أنشئ قاعدة التطوير (للتحقق أولًا) ومستخدم التطبيق:

```sql
-- قاعدة التحقق المؤقتة على MySQL 8 (سيُشغَّل عليها test/e2e والسكربتات الحية)
CREATE DATABASE `abdou_store_dev` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- مستخدم التطبيق: صلاحيات على قاعدة الإنتاج فقط (تُطبَّق لاحقًا أيضًا)
CREATE USER 'abdou_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON `abdou_store_dev`.* TO 'abdou_app'@'localhost';
-- لاحقًا بعد إنشاء قاعدة الإنتاج:
-- CREATE DATABASE `abdou_store` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- GRANT ALL PRIVILEGES ON `abdou_store`.* TO 'abdou_app'@'localhost';
-- FLUSH PRIVILEGES;

-- مستخدم تحقق مؤقت (يتيح لسكربتات الفحص إنشاء قواعد مؤقتة: create-owner-check/restore-drill)
-- يُحذف بعد انتهاء التحقق في الخطوة 7:
CREATE USER 'abdou_verify'@'localhost' IDENTIFIED BY 'CHANGE_ME_VERIFY_PASSWORD';
GRANT ALL PRIVILEGES ON *.* TO 'abdou_verify'@'localhost';
FLUSH PRIVILEGES;
```

- لا تفتح MySQL للخارج: `bind-address = 127.0.0.1` (الافتراضي في Ubuntu) ولا تفتح 3306 في GCP Firewall.
- `DATABASE_URL` يجب أن يحتوي `?charset=utf8mb4` لضمان تخزين النصوص العربية الافتراضية في الهجرات.

## 4) جلب التطبيق والبناء

```bash
sudo -iu abdou
cd /opt/abdou-store
git clone <REPO_URL> .
git checkout <TAG_OR_COMMIT>   # phase-8.4 أو main
mkdir -p file_storage .ai-usage
pnpm install --frozen-lockfile
pnpm build
```

> للتحقق على MySQL 8 نحتاج متصفحات Playwright أيضًا:
> ```bash
> sudo pnpm exec playwright install-deps chromium webkit
> pnpm exec playwright install chromium webkit
> ```

## 5) ملف البيئة `/etc/abdou-store/abdou-store.env`

```bash
sudo cp /opt/abdou-store/.env.example /etc/abdou-store/abdou-store.env
sudo chown root:abdou /etc/abdou-store/abdou-store.env
sudo chmod 640 /etc/abdou-store/abdou-store.env
sudo nano /etc/abdou-store/abdou-store.env
```

ضع القيم التالية (مع `<IP_DASHED>` و`<SLUG>` من الخطوة 1):

- `APP_BASE_DOMAIN=<IP_DASHED>.sslip.io` (مثال: `34-1-2-3.sslip.io`؛ المتجر على `https://<SLUG>.<IP_DASHED>.sslip.io`).
- `HOST=127.0.0.1` و`PORT=3000`.
- **مؤقتًا للتحقق (الخطوة 7):** `DATABASE_URL=mysql://abdou_app:<PASSWORD>@127.0.0.1:3306/abdou_store_dev?charset=utf8mb4`.
- `TRUST_PROXY=1` (وكيل عكسي واحد على نفس الـVM؛ `loopback` بديل أضيق).
- `ALLOW_PUBLIC_REGISTRATION=false`، `GOOGLE_LOGIN_ENABLED=false`، `AI_FEATURES_ENABLED=false`.
- `CRON_SECRET` (≥16 حرفًا) عبر `openssl rand -hex 32`.
- ثلاثة مفاتيح مختلفة (≥32 بايت لكل واحد) عبر `openssl rand -base64 32`: `JWT_SECRET`، `SECRETS_ENCRYPTION_KEY`، `MEDIA_SIGNING_KEY`. احتفظ بها لاحقًا لاسترجاع النسخ.
- اترك `BUILT_IN_FORGE_API_URL` و`BUILT_IN_FORGE_API_KEY` فارغين لاستخدام `file_storage/` المحلي.
- لا تضع `OWNER_PASSWORD` في هذا الملف.

## 6) بناء القاعدة من الصفر على MySQL 8

```bash
sudo -iu abdou
cd /opt/abdou-store
set -a; . /etc/abdou-store/abdou-store.env; set +a
node scripts/bootstrap-db.mjs --scan-only      # فحص توافق MySQL 8 دون اتصال
node scripts/bootstrap-db.mjs                  # يطبق كل الهجرات على abdou_store_dev
```

المتوقع: `server version: 8...` ثم `migrations applied` ثم `DONE migrations=71 tables=64` (63 جدول تطبيق + `__drizzle_migrations`). إن فشلت هجرة على MySQL 8 أصلحها هنا على الـVM قبل الإنتاج.

## 7) التحقق على MySQL 8 على الـVM (قبل الإنتاج)

نفّذ كل الفحوص على `abdou_store_dev` (قاعدة فارغة أنشئت من الصفر) ثم احذفها:

```bash
sudo -iu abdou
cd /opt/abdou-store
set -a; . /etc/abdou-store/abdou-store.env; set +a

# 1) اختبارات الوحدة والبناء
pnpm check
pnpm test
pnpm build

# 2) e2e كامل (يتطلب قاعدة اسمها يحتوي dev + APP_BASE_DOMAIN=localtest.me)
APP_BASE_DOMAIN=localtest.me pnpm e2e

# 3) السكربتات الحية (بعضها ينشئ قواعد مؤقتة لذلك نستخدم مستخدم التحقق المؤقت)
export DATABASE_URL="mysql://abdou_verify:CHANGE_ME_VERIFY_PASSWORD@127.0.0.1:3306/abdou_store_dev?charset=utf8mb4"
export APP_BASE_DOMAIN=localtest.me
pnpm exec tsx scripts/create-owner-check.ts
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

# 4) تمرين استرجاع على قاعدة dev (اختبار سكربتات النسخ الاحتياطي)
#    أنشئ نسخة محلية ثم استرجعها في قاعدة scratch:
node scripts/db-backup.mjs --out-dir /var/backups/abdou-store/verify --name verify
RESTORE_ADMIN_URL="mysql://abdou_verify:CHANGE_ME_VERIFY_PASSWORD@127.0.0.1:3306/mysql" \
  node scripts/db-restore-check.mjs /var/backups/abdou-store/verify/verify.sql
```

عند نجاح كل ما سبق، انتقل للإنتاج:

```bash
# عودة لبيانات بيئة الإنتاج
set -a; . /etc/abdou-store/abdou-store.env; set +a

sudo mysql <<'SQL'
DROP DATABASE IF EXISTS `abdou_store_dev`;
CREATE DATABASE `abdou_store` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON `abdou_store`.* TO 'abdou_app'@'localhost';
DROP USER IF EXISTS 'abdou_verify'@'localhost';
FLUSH PRIVILEGES;
SQL

# عدّل DATABASE_URL في /etc/abdou-store/abdou-store.env من abdou_store_dev إلى abdou_store
sudo nano /etc/abdou-store/abdou-store.env
```

ثم أعد تحميل البيئة وابنِ قاعدة الإنتاج:

```bash
set -a; . /etc/abdou-store/abdou-store.env; set +a
node scripts/bootstrap-db.mjs
```

> **ترقية قاعدة قائمة إلى 8.4:** خذ نسخة احتياطية أولًا. بعد موافقة المالك طبّق `pnpm db:migrate` (أو `node scripts/bootstrap-db.mjs`) ثم نفّذ استعلامات التحقق في `docs/migrations/phase-8.4-store-public-settings.md`. الهجرة معتمدة الآن لكن القاعدة الإنتاجية الجديدة تُنشأ من الصفر عبر bootstrap.

## 8) إنشاء حساب المالك والمتجر (`create-owner`)

يعمل فقط على قاعدة فارغة (بعد الهجرات وقبل أي بيانات). جرّب dry-run أولًا ثم `--apply` بكلمة سر تُقرأ من متغير بيئة دون ظهورها في السجل/الأوامر:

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

# 2) التنفيذ الفعلي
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

- الـslug هنا يجب أن يطابق النطاق المستخدم: `shop` → `https://shop.<IP_DASHED>.sslip.io`.
- المتوقع: مستخدم مالك واحد + متجر واحد + Modern v1 منشور + draft v1. إن كانت القاعدة غير فارغة سيرفض السكربت بأمان.

## 9) خدمة systemd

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

## 10) HTTPS + الوكيل العكسي على نطاق sslip.io

GCP Firewall يسمح بـ80/443 للـtag `abdou-store-web` (الخطوة 0). نطاق `shop.<IP_DASHED>.sslip.io` يحلّ إلى الـVM تلقائيًا؛ لا حاجة لسجلات DNS.

### الخيار أ) Caddy 2 (الأبسط — HTTPS تلقائي)

```bash
# ثبّت Caddy حسب التوثيق الرسمي (Ubuntu repo)
sudo cp /opt/abdou-store/deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile
# استبدل shop.example.com بـ shop.<IP_DASHED>.sslip.io
# واستبدل admin@example.com ببريدك
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

ملف المثال يتضمن: HTTPS تلقائي، `request_body { max_size 150MB }` (لأن `products.create` يقبل جسمًا حتى 140MB)، وتمرير `Host` و`X-Forwarded-Proto` و`X-Forwarded-Host`. **`TRUST_PROXY=1` في بيئة التطبيق إلزامي** ليعرف Express أن الطلب HTTPS.

### الخيار ب) nginx

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp /opt/abdou-store/deploy/nginx.conf.example /etc/nginx/sites-available/abdou-store.conf
sudo nano /etc/nginx/sites-available/abdou-store.conf
# استبدل shop.example.com بـ shop.<IP_DASHED>.sslip.io في server_name ومسارات الشهادة
sudo ln -s /etc/nginx/sites-available/abdou-store.conf /etc/nginx/sites-enabled/abdou-store.conf
sudo nginx -t
sudo certbot --nginx -d shop.<IP_DASHED>.sslip.io
sudo systemctl reload nginx
```

ملف المثال يتضمن `listen 443 ssl`، `client_max_body_size 150m`، وترويسات `X-Forwarded-*`، وتحويل HTTP→HTTPS. أعِد تشغيل التطبيق بعد أي تعديل على `TRUST_PROXY`:

```bash
sudo systemctl restart abdou-store
```

## 11) cron (جدولة + نسخ احتياطي)

### 11أ) جدولة المهام المحمية

```bash
sudo install -d -m 0750 -o root -g root /var/log/abdou-store
sudo cp /opt/abdou-store/deploy/crontab.example /etc/cron.d/abdou-store
sudo chmod 644 /etc/cron.d/abdou-store
sudo nano /etc/cron.d/abdou-store   # راجع المسارات وأزل التعليق عن metaAdsSync إن احتجته
```

- `forshipSync` كل 10 دقائق (مزامنة Ecotrack الداخلية تعمل كل 5 دقائق أيضًا؛ cron احتياطي آمن).
- `metaAdsSync` يتطلب `taskUid` خاصًا بحساب Meta (`meta_ad_accounts.scheduleCronTaskUid`) ولذلك هو معلّق مع placeholder.
- السكربت `deploy/cron/run-scheduled.sh` يقرأ `CRON_SECRET` من `/etc/abdou-store/abdou-store.env` ولا يطبعه.

### 11ب) النسخ الاحتياطي خارج الـVM

النسخ يجب أن تخرج من VM (مثلاً جهازك المنزلي/سيرفر آخر عبر SSH أو تخزين خارجي). جهّز مفتاح SSH لجذر الـVM نحو وجهة النسخ:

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

### 11ج) تمرين الاسترجاع الإلزامي

يتطلب مستخدم MySQL إداريًا محليًا لإنشاء/حذف قاعدة `restore_check_*` مؤقتة (يمرر في اللحظة فقط):

```bash
sudo RESTORE_ADMIN_URL='mysql://root:ROOT_PASSWORD@127.0.0.1:3306/mysql' \
  /opt/abdou-store/deploy/backup/restore-drill.sh
```

لاختبار النسخة الموجودة **خارج الـVM** فعليًا (يحاكي فقدان الـVM):

```bash
sudo RESTORE_FROM_REMOTE=1 \
  RESTORE_ADMIN_URL='mysql://root:ROOT_PASSWORD@127.0.0.1:3306/mysql' \
  /opt/abdou-store/deploy/backup/restore-drill.sh <TIMESTAMP>
```

المتوقع في النهاية: `RESULT: RESTORE VERIFIED` ثم `RESTORE DRILL PASS: stamp=... database=verified file_storage=verified ...`. يُنصح بتمرين شهري + قبل/بعد كل migration.

## 12) فحص ما بعد النشر

نفّذ من جهازك (استبدل `HOST=shop.<IP_DASHED>.sslip.io`):

```bash
HOST=shop.34-1-2-3.sslip.io

# HTTPS + تحويل HTTP
curl -fsSI https://$HOST/ | head -n 5
curl -sSI http://$HOST/ | grep -iE 'HTTP/|location'

# الصفحات العامة وSEO
curl -fsS https://$HOST/robots.txt | head
curl -fsS https://$HOST/sitemap.xml | head -c 500; echo
curl -fsS https://$HOST/ | grep -oE 'sf-theme-active|sf-store-public|<title>[^<]+' | head
curl -fsS -o /dev/null -w '%{http_code}\n' https://$HOST/store/privacy
curl -fsS -o /dev/null -w '%{http_code}\n' https://$HOST/store/terms
curl -fsS -o /dev/null -w '%{http_code}\n' https://$HOST/store/returns

# نقطة cron محمية (بدون سر يجب أن تُرفض)
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://$HOST/api/scheduled/forshipSync   # المتوقع 403
```

فحوص الـVM:

```bash
sudo systemctl is-active abdou-store
sudo journalctl -u abdou-store -p err --since '15 min ago' --no-pager
sudo ls -ld /opt/abdou-store/file_storage /etc/abdou-store/abdou-store.env
ss -ltnp | grep ':3000'
sudo ss -ltnp | grep ':3306'   # يجب أن يكون 127.0.0.1 فقط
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

المتوقع على قاعدة أنشئت من الصفر: `migrations=71`، `users=1`، متجر واحد نشط، `versions=1`، `drafts=1`.

فحوص المتصفح:

1. افتح `https://<HOST>/login` وسجّل الدخول بحساب المالك.
2. تأكد أن اللوحة تفتح وتظهر بيانات المتجر، وأن الإعدادات ← «المتجر والقانونية» تعمل.
3. افتح `https://<HOST>/` وتأكد من ظهور واجهة المتجر وصفحة منتج بعد إضافة منتج.
4. في أدوات المتصفح تأكد أن كوكي `session` يحمل `Secure; HttpOnly` (يتطلب `TRUST_PROXY` صحيحًا).
5. جرّب رفع صورة منتج للتأكد من الكتابة في `file_storage/`.

## 13) التراجع (Rollback)

### 13أ) تراجع التطبيق فقط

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

### 13ب) تراجع هجرة 8.4 (SQL)

اتبع `docs/migrations/phase-8.4-store-public-settings.md`:

1. أوقف الخدمة: `sudo systemctl stop abdou-store`.
2. أعِد الكود إلى ما قبل 8.4 (لأن الإصدار الجديد يكتب في العمود الجديد).
3. نفّذ SQL التراجع (يعيد `storePublicSettings` إلى `aiStyleConfig` ثم يحذف العمود، ويحذف آخر صف في `__drizzle_migrations` إن كانت آخر هجرة مطبقة فقط).
4. شغّل الخدمة وتحقّق من الإعدادات العامة وصفحات `/store/privacy|terms|returns`.

### 13ج) تراجع كامل من نسخة احتياطية

```bash
sudo systemctl stop abdou-store

# القاعدة
gunzip -c /var/backups/abdou-store/<STAMP>/db-<STAMP>.sql.gz | sudo mysql -u root abdou_store

# الوسائط (احتفظ بالنسخة الحالية جانبًا أولًا)
sudo mv /opt/abdou-store/file_storage /opt/abdou-store/file_storage.before-restore
sudo tar -xzf /var/backups/abdou-store/<STAMP>/file_storage-<STAMP>.tar.gz -C /opt/abdou-store
sudo chown -R abdou:abdou /opt/abdou-store/file_storage

sudo systemctl start abdou-store
sudo systemctl status abdou-store --no-pager
```

> **مفاتيح `JWT_SECRET` و`SECRETS_ENCRYPTION_KEY` و`MEDIA_SIGNING_KEY` يجب أن تبقى نفسها عند استرجاع نسخة قديمة**؛ تغييرها يبطل الجلسات ويجعل الأسرار المشفرة القديمة غير قابلة للقراءة.

## 14) ملاحظات تشغيلية ومراجع

- **التكلفة/التجربة المجانية:** راقب رصيد التجربة في Billing؛ أوقف الـVM (`gcloud compute instances stop abdou-store-vm --zone=<ZONE>`) عند عدم الاستخدام (الـIP الثابت غير المرفق قد يُحتسب بتكلفة رمزية). لا تفتح المنافذ إلا 80/443.
- **النطاق المؤقت:** `sslip.io` مناسب للاختبار والإطلاق الأولي؛ عند الانتقال لنطاق حقيقي بدّل `APP_BASE_DOMAIN` واسم المضيف في Caddy/nginx فقط.
- **التخزين:** `file_storage/` مساحة دائمة على قرص الـVM؛ النسخ الاحتياطي اليومي يخرجها من الـVM. لا تضبط `BUILT_IN_FORGE_*`.
- **الأسرار:** `/etc/abdou-store/abdou-store.env` بصلاحية 640 و`backup.env` بصلاحية 600، ولا تُرفع إلى git.
- **الهجرات:** قاعدة الإنتاج الجديدة تُبنى بـ`bootstrap-db.mjs` (يشمل 0070). أي قاعدة قائمة: نسخة احتياطية ثم `pnpm db:migrate` ثم التحقق.
- **العمليات:** `deploy/backup/backup.sh` و`restore-drill.sh` و`deploy/cron/run-scheduled.sh` تحتاج `chmod +x` بعد النسخ من Windows إن فقدت الصلاحية.
- **مراجع:** `.env.example`، `docs/migrations/phase-8.4-store-public-settings.md`، `docs/pre-launch-checklist.md`، `docs/phase8-progress.md`.
