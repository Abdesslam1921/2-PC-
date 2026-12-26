# Phase 7 — أساسات الإطلاق (كود فقط)

> يُحدَّث هذا الملف بعد كل بند ويُcommit. لا migrations بلا موافقة صريحة، ولا تعديل على البنود خارج الترتيب.

## الترتيب المعتمد

| البند | العنوان | الحالة |
|---|---|---|
| 7.1 | فصل المفاتيح (`JWT_SECRET` للجلسات · `SECRETS_ENCRYPTION_KEY` للتشفير · `MEDIA_SIGNING_KEY` لتوقيع `/api/media`) + نسخ v1/v2 + سكربت إعادة تشفير + حارس إنتاج | **مكتمل** |
| 7.2 | ثيم الصفحات الداخلية (منتج/باقة/فئة/سلة/دفع/شكر) | **مكتمل** — وسم `phase-7.2-complete` (أدلة آلية؛ الفحص اليدوي أجّله المالك للنهاية) |
| 7.3 | خط أنابيب الصور (ضغط + WebP/AVIF + أحجام + `srcset/sizes`) | **مكتمل** — وسم `phase-7.3-complete` (الدفعة 3 المستبدلة انتقلت لـ7.7) |
| 7.4 | outbox إجراءات Call Center + إشعارات المعيَّن فقط | **مكتمل** — وسم `phase-7.4` (بلا migration؛ CAS على `expectedStatus/updatedAt` + `ageMs`) |
| 7.5 | الجداول المتبقية (المنتجات ← ProShip ← بقية اللوحة) عبر `ResponsiveView` | **مكتمل** — وسم `phase-7.5` (بلا migration؛ لا لمس `store-1`) |
| 7.6 | بنود صغيرة (تباين، أهداف لمس، `trust proxy`، إلخ) | لم يبدأ — البند الأمني العالي (رفع واتساب + `/manus-storage`) أُصلح مبكراً في 7.3؛ سُجّل فـ`docs/defect-log.md` |
| 7.7 | اختبارات E2E بمتصفح حقيقي (Playwright: Chromium + WebKit) + اختبارات regression + قياس CDP على dev وproduction | **مقبول ومكتمل** — 9/9 سيناريوهات PASS، قياس production عبر `pnpm build` + سيرفر الإنتاج، 0 بقايا، `store-1` دون تغيير؛ tag `phase-7.7` |
| 7.8 | تدقيق التبعيات + ترقيات أمنية مرتبة + vitest | **مكتمل** — تحققات 7.7 (checksum + إثبات G/H) + قفل سيرفر التطوير + حدود الأجسام + الدفعات 1–6 + vitest@4.1.12؛ audit من 73 إلى 6 (0 critical/high)؛ tag `phase-7.8` |

## سجل 7.1 — فصل المفاتيح (مكتمل)

### جرد استخدامات `JWT_SECRET` / `cookieSecret`

| الاستخدام | الملف | بعد 7.1 |
|---|---|---|
| توقيع/تحقق جلسات JWT | `server/_core/auth.ts` · `server/_core/sdk.ts` | يبقى على `JWT_SECRET` فقط |
| HMAC لحالة OAuth (Google) | `server/googleOAuth.ts` | يبقى على `JWT_SECRET` (جزء من تدفق المصادقة، عمرها 10 دقائق) |
| تشفير الأسرار AES-256-GCM | `server/secureSecrets.ts` | الكتابة `v2:` بمفتاح `SECRETS_ENCRYPTION_KEY`؛ القراءة تقبل v1 (من `JWT_SECRET`) وv2 |
| توقيع `/api/media` | `server/_core/mediaSignature.ts` | `MEDIA_SIGNING_KEY` (fallback محلي للتطوير فقط عند غيابه؛ الإنتاج يرفض البدء بدونه) |
| HMAC ويب هوك الحاملات | `server/forshipCore.ts` | سر كل حامل (`carriers.webhookSecret`) — خارج نطاق `JWT_SECRET` |
| HMAC `appsecret_proof` | `server/metaCampaignExecution.ts` | `META_OAUTH_CLIENT_SECRET` — خارج النطاق |

### جداول الأسرار المشفّرة (بلا migration)

`delivery_carrier_connections.apiTokenEncrypted` · `merchant_carrier_credentials.api_token` · `store_connecteurs.secretEncrypted` · `meta_oauth_states.codeVerifierEncrypted` · `meta_ad_accounts.accessTokenEncrypted` · `tracking_retarget_settings.whatsappTokenEncrypted` · `store_connecteur_pixels.accessTokenEncrypted`.

### التغييرات

- `server/secureSecrets.ts`: مغلّف `v2:<iv>.<tag>.<ciphertext>` بمفتاح `SHA-256(SECRETS_ENCRYPTION_KEY)`، وقراءة `v1:`/بلا بادئة بمفتاح `SHA-256(JWT_SECRET)` القديم؛ رفض الإصدارات المجهولة/العبث/المفتاح الغائب/الأقصر من 32 بايت. الرسائل لا تحوي أسرارًا.
- `server/_core/mediaSignature.ts`: استخدام `MEDIA_SIGNING_KEY`؛ عند `NODE_ENV=production` بدون المفتاح يرمي خطأ (fallback القديم للتطوير/الاختبار فقط).
- `server/_core/productionEnvGuard.ts`: يرفض البدء في الإنتاج إذا غاب أي من المفاتيح الثلاثة أو كان أقصر من 32 بايت (يقيس `Buffer.byteLength(..., "utf8")` أي البايتات الفعلية UTF-8 لا عدد الحروف) أو كان مفتاحًا ضعيفًا (نمط متكرر/تنوع حروف أقل من 4) أو تكرّر بين مفتاحين.
- `.env.example`: أسماء متغيرات الإنتاج المطلوبة فقط بلا قيم، مع أوامر التوليد (`openssl rand -base64 32` أو Node `crypto.randomBytes(32).toString('base64')`)، وتنبيه أن المفاتيح الثلاثة مختلفة، وأن `SECRETS_ENCRYPTION_KEY` لا يُبدَّل بعد `--apply` بلا خطة إعادة تشفير، وأن التدوير المستقبلي يحتاج مغلّف `v3` بمفتاحين متزامنين (غير مصمم بعد).
- `scripts/reencrypt-secrets.ts`: `--dry-run` (افتراضي) يعدّ/يتحقق من كل صف بلا كتابة؛ `--apply` يتحقق من فك التشفير وإعادة التشفير ومطابقة النص قبل الاستبدال، يأخذ نسخة `scripts/db-backup.mjs`، يحدّث داخل معاملة مع CAS (`WHERE id=? AND col=?`)، ثم يتحقق بعد الكتابة. idempotent (يتخطى `v2:`). لا يطبع أي سر/نص مشفر.
- `scripts/secrets-rotation-check.ts`: يزرع صفوف probe بـv1 في الجداول السبعة، يتحقق قبل/بعد، يشغّل dry-run ثم apply ثم apply ثانية، ويتحقق من التنظيف (0 بقايا).
- اختبارات: `server/secureSecrets.test.ts` (8) + توسعة `productionEnvGuard.test.ts` (11، منها رفض مفتاح من 32 حرفًا متكررًا و`abcd` مكررًا) + اختبار مفتاح التوقيع المخصص في `digitalDownloads.test.ts` (13).

### نتائج التحقق الفعلي (قاعدة التطوير)

- `pnpm check`: 0 أخطاء.
- `pnpm test`: **686 ناجح · 5 متخطّى · 0 فاشل** (99 ملفًا ناجحًا · 4 متخطاة).
- `reencrypt-secrets.ts --dry-run` قبل: 5 قيم موجودة (3 `delivery_carrier_connections` + 1 `merchant_carrier_credentials` + 1 `meta_oauth_states`) كلها v1 وقابلة للفك، 0 unreadable.
- `secrets-rotation-check.ts`: **10/10 PASS** (probes السبعة + dry-run بلا كتابة + apply مع Backup OK + فك v2 + apply ثانية idempotent + dry-run عام 0 unreadable/0 legacy + لا أسرار في المخرجات + تنظيف 0).
- النسخة الاحتياطية قبل apply: `%TEMP%\kilo\abdou-backup-2026-12-18T11-10-02-532Z.sql` (358,058 بايت).
- **تنبيه أمني للنسخة الاحتياطية:** تحتوي بيانات زبائن وأسرارًا بصيغة v1؛ يجب نقلها إلى مكان دائم محمي (صلاحيات مقيدة/تشفير) وحذفها من `%TEMP%\kilo` عند انتهاء Phase 7.
- `reencrypt-secrets.ts --dry-run` بعد: total=5 · v2=5 · to_migrate=0 · unreadable=0.
- مفاتيح محلية أُضيفت إلى `.env` (غير متعقّب) بطول 43 بايت لكل مفتاح ومختلفة عن بعضها؛ لم تُطبع أي قيمة.

### خطة التراجع

1. النسخة الاحتياطية أعلاه هي نقطة الرجوع؛ يمكن التحقق منها عبر `scripts/db-restore-check.mjs` على قاعدة scratch قبل أي استرجاع.
2. الكود الجديد يقرأ v1 وv2 معًا؛ لا يلزم استرجاع فوري. إن لزم الرجوع لكوميت أقدم (لا يفهم `v2:`) يجب أولًا استرجاع الجداول السبع من النسخة الاحتياطية (كلها v1) ثم نشر الكود القديم.
3. الاحتفاظ بـ`SECRETS_ENCRYPTION_KEY` و`MEDIA_SIGNING_KEY` في مدير أسرار الإنتاج ونسخته الاحتياطية منفصلًا عن قاعدة البيانات؛ فقدان مفتاح التشفير بعد apply يفقد القدرة على فك v2.
   - **تدوير `SECRETS_ENCRYPTION_KEY` مستقبلًا:** يحتاج خانة إصدار `v3` مع مفتاحين متزامنين للقراءة أثناء الترحيل (المفتاح القديم + الجديد) ثم إعادة تشفير ثم إسقاط القديم؛ هذا التصميم **غير مصمم/غير منفّذ بعد** ولا يُدوَّر المفتاح الحالي بدونه.
4. لا migration جديدة في هذا البند (لم يُنشأ أي ملف هجرة).

## سجل 7.2أ — ثيم المتجر على تدفق صفحة المنتج (مكتمل، بانتظار الموافقة)

### الأساس المشترك
- `shared/storefront/themeDefaults.ts` (نقل القيم الافتراضية + إضافة `--sf-font-heading/body/price` = Rubik لكل القوالب الأربعة؛ الخط الفعلي للرئيسية كان Rubik موروثاً والاختلاف في الأوزان فقط).
- `shared/storefront/themeResolve.ts`: حل موحد للتوكنات (`templateDefaultTokens` ثم `buildStorefrontTokenOverrides`) + اشتقاق `--sf-color-primary-hover` (20% نحو الأسود) و`--sf-color-primary-foreground` (أسود/أبيض حسب luminosity) عند تخصيص الأساسي دون explicit override + `applyThemeColorChange` لمحرر الثيم (تحديث hover تلقائياً ويحترم hover اليدوي) + مولّد CSS آمن.
- استعمال الحل الموحد في `StorePublic` و`StoreEditorPage` و`Templates` و`BuilderPage` و`ThemeEditorPage` و`ThemePanel` (لا تغيير في منطق المحرر غير اشتقاق hover).
- `StorefrontThemeRoot` (`data-sf-root` + `data-sf-skin="inner"`) + قاعدة خطوط داخلية في `storefront.tokens.css`؛ Legacy لا يحصل على `data-sf-root` ولا حقن.
- `server/storefrontPublic.ts`: استخراج حل `publicConfig` المشترك (نفس fallback/الكاش/tenant isolation).
- `server/storefrontThemeHtml.ts`: حقن `<style id="sf-theme-tokens">` + `<meta name="sf-theme-active">` في `<head>` لمسارات المتجر العامة فقط (وليس الداشبورد/المحرر)، بقيم مُتحقق منها، مع دعم nonce جاهز لـCSP، idempotent، fallback آمن عند الخطأ؛ يستخدم نفس الكاش المُبطَل عند publish/rollback/template_select.

### تدفق صفحة المنتج (7.2أ)
- تحويل الألوان في: `ProductLanding`، `DirectCodOrderForm`، `DigitalOrderForm`، `ContactBar`، `MessageOrderWidget`، `SharkCodExitPopup`، `CheckoutUpsellPopup`، `ThankYouPopup`، `FloatingChatbot`، `BrandLockup` إلى توكنات `--sf-*` مع fallback مطابق للقيمة القديمة. نجاح/خطر/overlay بقيت دلالية ثابتة. ألوان WhatsApp/الشارات الدلالية بقيت ثابتة.
- نص الأزرار فوق الأساسي = `--sf-color-primary-foreground`؛ نص/أيقونات الأساسي فوق الأسطح الفاتحة تستعمل `primary-ink` (Bold #8A6100) ثم primary.
- خطوط: body = `--sf-font-body`، العناوين = `--sf-font-heading`، الأسعار = `--sf-font-price` (كلها fallback Rubik).
- لا تغيير على منطق الأسعار/الطلبات/المخزون ولا migration ولا لمس صفحات الداشبورد/المحرر سوى اشتقاق hover.

### التحقق
- `pnpm check`: 0 أخطاء.
- `pnpm test`: 102 ملف ناجح · 4 متخطى؛ 709 اختبار ناجح · 5 متخطى.
- اختبارات جديدة: `themeResolve.test.ts` (8)، `server/storefrontThemeHtml.test.ts` (10)، `StorefrontThemeRoot.ui.test.tsx` (3) + تحديث `ProductLanding.ui.test.tsx`.
- تدقيق تباين آلي على صفحة المنتج المرسومة كاملة (390/1440): 0 مخالفات للقوالب الأربعة + ثيم أحمر مخصص (#C81E1E يشتق hover #A01818 وforeground #FFFFFF)؛ Legacy بلا `data-sf-root` وبلا حقن وبنفس 20 ملاحظة baseline (بلا تغيير).
- لقطات قبل/بعد WebP (< 92KB لكل لقطة) في `docs/previews/phase7-2a/` مع ملخص في `audit-summary.json`؛ متاجر `probe72a-*` حُذفت والتأكد 0 بقايا؛ لم يُلمس `store-1`.
- سكربتات حية: `public-payload-check` 11/11، `storefront-versions-check` 12/12، `seo-check` 9/9. فحص HTML حي: متجر منشور فيه style/meta، Legacy بلا شيء، والأحمر يحمل hover/foreground المشتقين.

### متبقٍ (7.2ب بعد الموافقة على اللقطات)
- `/b/:slug`، `/store/category/:slug`، السلة (`CartView` + `StoreHeader/StoreFooter`)، `/store/checkout`، وربط الجذر المشترك بها، وتحديث اللقطات/التدقيق النهائي.

### ملحق 7.2أ — لقطات الحالات التفاعلية + اختبارات المحرر (بانتظار الموافقة قبل 7.2ب)

- لقطات حالات تفاعلية 390px لكل من Bold وBoutique والثيم الأحمر في `docs/previews/phase7-2a/states/`:
  - `cod-validation` (خطأ تحقق خادمي حقيقي في نموذج COD مع رسالة الخطأ)، `upsell`، `exit`، `thankyou`، `chat`، `digital`.
  - كل اللقطات WebP ≤ 20KB، وخالية من شريط المعاينة التطويري.
- تدقيق تباين آلي جديد على كل الحالات (18 حالة): **0 مخالفات** (`states/audit.json`).
- إصلاحات تباين ناتجة: نصوص/أيقونات فوق `accent-soft` تستعمل `--sf-color-text` (Bold `#8A6100` كان 2.96 على `#F5B13D`)، وتسمية نافذة الـupsell على التدرج الفاتح تستعمل `primary-ink → text`.
- اختبار `ThemePanel.ui.test.tsx` (3): تغيير الأساسي يشتق hover، hover اليدوي يبقى، واسترجاع ثيم محفوظ قبل 7.2 به hover صريح لا يغيّره.
- متاجر `probe72s-*` حُذفت بالكامل (`stores=0, users=0, versions=0, products=0, orders=0, shark=0`) ولم يُلمس `store-1`.

## سجل 7.2c — بذر Modern عند الإنشاء + أداة ترحيل Legacy (dry-run جاهز، بانتظار الموافقة على --apply)

### قرار المالك المنفذ
- الخيار A: كل متجر جديد يُنشئ Modern منشوراً (v1) + مسودة v1 داخل معاملة واحدة.
- **لا kill-switch**: نقطة الرجوع هي tag `pre-7.2c` + `--rollback-run <runId>` + نشر الكود السابق؛ كود Legacy يبقى كما هو حتى 7.2d.
- تأكيد الأعمدة الحية: `storefront_audit_logs.action` هو `VARCHAR(48)` و`note` هو `VARCHAR(255)` (ليست ENUM) → لا migration. رغم ذلك نستخدم القيمة الموجودة `action='publish'` مع علامة في `metadataJson` (`source`, `bootstrap`, `templateKey`, `runId`) والملاحظة `bootstrap:modern` / `legacy-migration:modern:<runId>` / `self-heal:modern`.

### التنفيذ
- `server/storefrontDb.ts`: دالة DB-layer واحدة idempotent `ensureDefaultStorefront(storeId, options)` — تتخطى المتاجر التي لها إصدار، وتنشئ مسودة v1 فقط إن لم توجد (تحافظ على المسودة القائمة)، تنشر Modern v1، تكتب سجل تدقيق `publish`، وتصلح المتاجر الشاذة بلا إصدار.
- `server/storeCreation.ts`: نقطة الإدراج الوحيدة في `stores` (`createStoreWithDefaultStorefront`) داخل transaction مع `ensureDefaultStorefront`؛ `server/routers/stores.ts` و`server/_core/stores.ts` (الإنشاء التلقائي) يستعملانها.
- سكربتات الفحص (`seo-check`, `call-center-flush-check`, `orders-concurrency-check`, `storefront-concurrency-check`) حُوّلت لاستعمال نفس دالة الإنشاء وتنظف صفوف storefront.
- اختبار حارس `server/storeCreation.test.ts`: يفشل إذا ظهر أي `insert(stores)`/`INSERT INTO stores` خارج `server/storeCreation.ts`، + اختبارات idempotency/self-heal/حفظ المسودة/عدم لمس المنشور.
- اختبارات فراغ متجر جديد: `ModernStorefront.empty.ui.test.tsx`، حالة السلة الفارغة، حالة المنتج غير الموجود، وسكربت حي `storefront-empty-store-check.ts` (11/11: v1 منشور، publicConfig، كتالوج فارغ، HTML الرئيسية/المنتج 404/السلة، sitemap بعنوان واحد، robots، self-heal).
- أداة الترحيل `scripts/storefront-legacy-migrate.ts`: dry-run افتراضي (SELECT فقط)، حماية `store-1` (id 30001/slug)، يتخطى أي متجر له إصدارات، تنفيذ `--apply` يتطلب `--backup` ويطابق checksum لـstore-1 قبل/بعد، و`--rollback-run` يحذف فقط صفوف runId بشرط عدم تغيّر التاريخ/المسودة.
- tag `pre-7.2c` على `c1aef64` مدفوع لـorigin؛ نسخة احتياطية دائمة: `C:\dev\abdou-store-backups\abdou-backup-2026-12-22T11-14-53-970Z.sql` (356210 bytes).

### نتيجة dry-run (لم يُطبّق --apply بعد)
- المرشحون الخمسة: ids `1, 90002, 180001, 240001, 240002` (كلهم 0 إصدارات، 0 مسودات).
- `store-1` (id 30001): `skip_protected` — Bold v41، 41 إصدار، مسودة v546، checksum `86ca3eb30444ce0db2dc639c0acbd5c710976ff3148793c3da16737d987ffcbf` ثابت قبل/بعد.
- `pnpm check` سليم؛ `pnpm test`: 105 ملف ناجح/4 متخطى، 721 اختبار ناجح/5 متخطى.
- سكربتات حية: `storefront-empty-store-check` 11/11، `seo-check` 9/9، `public-payload-check` 11/11، `call-center-flush-check` 7/7، `orders-concurrency-check` 41/41، `storefront-concurrency-check` 13/13.

### ملحق 7.2c — تنفيذ --apply والتحقق + تصحيح self-heal + ملاحظة مهلة اختبارات UI

- **تنفيذ الترحيل:** `--apply --backup "C:\dev\abdou-store-backups\abdou-backup-2026-12-22T11-14-53-970Z.sql"` نجح.
  - **runId للتراجع:** `legacy-2026-12-22T16-53-56-715Z` (التقرير في `C:\dev\abdou-store-backups\legacy-modern-apply-report.json`).
  - المتاجر الخمسة (1, 90002, 180001, 240001, 240002): Modern v1 منشور + مسودة v1 + تدقيق `publish` بعلامة `{"source":"legacy_migration","bootstrap":true,"runId":"legacy-2026-12-22T16-53-56-715Z"}`.
  - **store-1:** checksum قبل/بعد `86ca3eb30444ce0db2dc639c0acbd5c710976ff3148793c3da16737d987ffcbf` ثابت، Bold v41، 41 إصدار، مسودة v546، 0 سجلات migration.
  - إعادة dry-run بعد التطبيق: `candidates=0` وكل الخمسة `skip_has_versions` مع checksum ثابت.
  - حقن `<head>` تحقق للخمسة (`sf-theme-tokens` + `--sf-color-primary:#0F766E` + canonical) ولقطة Modern في `docs/previews/phase7-2c/migrated-dev-home-{390,1440}.webp`.
  - أُعيد تشغيل سيرفر التطوير بعد التطبيق (كاش publicConfig نظيف).
- **تصحيح self-heal:** `ensureDefaultStorefront` لا يُستدعى من `publicConfig`/أي GET عام. القراءة العامة للمتجر بلا إصدار تخدم **Modern قراءة فقط** (`fallback:true`, `fallbackReason:"no_published_version"`, `versionNumber:null`) + تحذير log + كاش، بلا أي كتابة. الـself-heal يُستدعى في مسارات المالك فقط: الإنشاء (`createStoreWithDefaultStorefront`)، لوحة المالك (`stores.active`)، ومحرر القالب (`storefront.managed` و`startEditing`) عبر `selfHealStorefrontForOwner` (idempotent، best-effort). اختبارات: public read لا يكتب ولا يستدعي self-heal، وowner paths تستدعيه، إضافة لاختبار حي في `storefront-empty-store-check` (12/12).
- **سكربت الترحيل:** أُصلح خروجه (كان ينتظر pool الخاص بـDrizzle) ليعمل `--rollback-run` بدون تعليق.
- **ملاحظة اختبارات UI:** الاختبارات الثقيلة مثل `ProductCreate.ui.test.tsx` تحتاج مهلة أكبر عند تشغيلها ضمن الجولة الكاملة المتوازية (قد تنتهي مهلة Vitest الافتراضية تحت التزاحم؛ تنجح منفردة).
- السكربتات الحية بعد التطبيق: `seo-check` 9/9، `public-payload-check` 11/11، `storefront-empty-store-check` 12/12، `call-center-flush-check` 7/7، `orders-concurrency-check` 41/41، `storefront-concurrency-check` 13/13.

## سجل 7.2ب — ثيم الصفحات الداخلية المتبقية (مكتمل، بانتظار الموافقة)

### الترتيب المنفذ (commit لكل خطوة)
- `ed5f7ad`: خطوة تمهيدية بلا تغيير سلوك — استخراج `CartView` و`StoreHeader` و`StoreFooter` (و`formatPrice` المشترك) من `Storefront.tsx` إلى ملفات مستقلة (`client/src/pages/CartView.tsx` · `client/src/components/StoreHeader.tsx` · `client/src/components/StoreFooter.tsx` · `client/src/storefront/format.ts`). الاختبارات القائمة تمر بلا تعديل.
- `9b3ce30`: `/b/:slug` (`BundleLanding`) — تغليف بـ`StorefrontThemeRoot` في حالات التحميل/الخطأ/المحتوى وتحويل كل الألوان/الحدود/الأسطح/الأسعار إلى توكنات `--sf-*` مع fallback مطابق للقديم. شارات `accent-soft` تستعمل `--sf-color-text` (إصلاح تباين Bold/Boutique). الاختبار الجديد `BundleLanding.ui.test.tsx` (3).
- `d27f6f4`: `/store/category/:slug` (`StoreCategory`) — `StorefrontThemeRoot` + توكنات؛ fallback الأساسي `#0F766E` بالضبط، مع fallback مطابق لبقية القيم القديمة. الاختبار الجديد `StoreCategory.ui.test.tsx` (3).
- `1393119`: السلة — `CartView` + `StoreHeader` + `StoreFooter` بجذر الثيم والتوكنات (شارة السلة والتنبيه والنصوص فوق الأساسي، footer بـ`text-muted`). تحديث `StorefrontCart.ui.test.tsx` (+1).
- `9bd654d` + `d605a26`: `/store/checkout` (النموذج/الخطأ/حالة التأكيد/نافذة الشكر المثيمة سابقاً) — توكنات كاملة مع fallback مطابق، نصوص فوق الأساسي بـ`primary-foreground`، الألوان الدلالية (نجاح/خطر/تحذير) ثابتة، وخط السعر على الإجماليات. تحديث `Checkout.ui.test.tsx` (+1).
- `a021852`: تحديث عقد `ui.contract.test.ts` لقراءة `CartView.tsx` بعد الاستخراج + إصلاح `storefront-versions-check.ts` (يحذف المسودة القائمة داخل معاملة تُرجع للخلف قبل زرع مسودة probe، حتى يعمل مع المتاجر المزروعة/المهاجَرة في 7.2c).

### القواعد المطبقة
- fallback مطابق للقيمة الحالية لكل توكن؛ لا تغيير بصري في Legacy (بلا `data-sf-root`).
- النص/الأيقونات فوق الأساسي = `--sf-color-primary-foreground` (Bold `#0C2A26`)، والنص النحاسي على الأسطح الفاتحة = `--sf-color-primary-ink` ثم primary.
- hover مشتق من الأساسي (الأحمر `#C81E1E` → `#A01818`، foreground `#FFFFFF`)، والخطوط body/heading/price، والألوان الدلالية ثابتة.
- لا تغيير في منطق الأسعار/الطلبات/المخزون، ولا migration، ولا API changes، ولا لمس `store-1`.

### التحقق
- `pnpm check`: 0 أخطاء.
- `pnpm test`: **107 ملف ناجح · 4 متخطى؛ 731 اختبار ناجح · 5 متخطى**.
- لقطات قبل/بعد WebP (390 و1440) في `docs/previews/phase7-2b/{before,after}/`: 8 حالات × 4 قوالب/ثيمات × عرضين × مرحلتين = **128 لقطة** (أقصى حجم 45KB، خالية من شريط المعاينة التطويري):
  - `bundle`, `category`, `cart-empty`, `cart-items`, `checkout-normal`, `checkout-error` (خطأ تحقق خادمي حقيقي)، `checkout-confirm`, `checkout-thankyou`.
  - القوالب/الثيمات: Modern وBold وBoutique والأحمر (#C81E1E).
- تدقيق تباين آلي على كل اللقطات المرسومة (64 حالة بعد): **0 مخالفات** (`after-audit.json`)؛ خط الأساس قبل: 64 حالة بـ440 مخالفة (`before-audit.json`) وكلها `sfRoot=false` قبل و`sfRoot=true, skin=inner` بعد.
- متاجر `probe72b-*` المؤقتة (4 متاجر + 4 مالكين + 8 منتجات + 4 تصنيفات + 4 عروض + 8 إصدارات + 105 طلبات) حُذفت بالكامل والتأكد 0 بقايا؛ `store-1` لم يُلمس: checksum `86ca3eb30444ce0db2dc639c0acbd5c710976ff3148793c3da16737d987ffcbf` ثابت (Bold v41 · 41 إصدار · مسودة v546).
- سكربتات حية: `public-payload-check` 11/11، `storefront-versions-check` 12/12، `seo-check` 9/9، `storefront-empty-store-check` 12/12، `storefront-snapshots-audit` (6 متاجر strict-valid، 46 إصدار strict-valid)، `storefront-legacy-migrate` dry-run: candidates=0 وstore-1 stable.

### ملاحظات معروفة
- في حالة خطأ الدفع الخادمي كانت تظهر رسالة tRPC الخام؛ عُولجت في 7.2د عبر `orderErrors.ts` (رسائل عربية على مستوى الحقل بلا تفاصيل خام).
- `checkout-confirm` لقطة صفحة التأكيد بعد إخفاء نافذة الشكر؛ `checkout-thankyou` لقطة النافذة فوق نفس الحالة.

## سجل 7.2د — تقاعد Legacy فعلياً (مكتمل، بانتظار الموافقة)

### ما قبل الحذف
- tag `pre-7.2d` على `6233f5a` قبل أي تعديل (نقطة الرجوع).
- تأكيد المتاجر الستة: `1، 30001، 90002، 180001، 240001، 240002` كلها لديها إصدار منشور (عدد الإصدارات: 1، 41، 1، 1، 1، 1).
- **أين يُستدعى self-heal؟** `ensureDefaultStorefront` يُستدعى في مسارات المالك فقط: إنشاء المتجر (`server/storeCreation.ts`)، ولوحة المالك عبر `stores.active` (`server/routers/stores.ts`)، ومحرر القالب عبر `storefront.managed` و`startEditing` (`server/routers/storefront.ts`) باستدعاء `selfHealStorefrontForOwner`. لا يُستدعى من `storefront.publicConfig` ولا من `resolvePublicConfigForStore` ولا من أي طلب عام؛ القراءة العامة للمتجر بلا إصدار تخدم Modern قراءة فقط + تحذير log بلا كتابة.
- `store-1` (id 30001) checksum `86ca3eb30444ce0db2dc639c0acbd5c710976ff3148793c3da16737d987ffcbf` ثابت قبل/بعد؛ لا migration.

### رسائل أخطاء الدفع (commit `6911a02`)
- `client/src/storefront/orderErrors.ts`: يحوّل أخطاء Zod/TRPC إلى رسائل عربية ثابتة على مستوى الحقل (`customerName`، `customerPhone`، `customerEmail`، `wilaya`، `municipality`، `address`، `notes`، `quantity`، `lines`، `turnstile`، `form`) دون تمرير JSON الخام أو تفاصيل داخلية؛ يغطي شكل Zod JSON في رسالة tRPC وشكل `zodError.fieldErrors` ورسائل الخادم المعروفة (مثل الكمية غير المتوفرة).
- `Checkout.tsx`: عرض أخطاء الحقول تحت الحقول + `aria-invalid` / `aria-describedby`، ورسائل عامة عربية للكمية/النموذج؛ لا يظهر أي `error.message` خام.
- `DirectCodOrderForm.tsx`: نفس المعالجة لنموذج COD في صفحة المنتج/الباقة (اسم/هاتف/ولاية/بلدية/عنوان/كمية/تحقق أمني).
- اختبارات: `orderErrors.test.ts` (9)، `Checkout.ui.test.tsx` (+3)، `DirectCodOrderForm.ui.test.tsx` (+3)؛ وتؤكد غياب أي JSON خام أو تفاصيل داخلية من DOM.

### إزالة Legacy (commit `dc23740`)
- حُذف: `client/src/pages/Storefront.tsx` (CatalogView + القوالب القديمة market-pro/fashion-luxe/electro-hub/beauty-glow)، `client/src/pages/Storefront.ui.test.tsx`، ومجلد الأصول القديمة `client/src/store-templates/`.
- `StorePublic.tsx`: أُزيل فرع `null`/Legacy؛ كل متجر يعرض قالباً معتمداً (Modern افتراضياً وقراءة فقط للحالة الشاذة) داخل `data-sf-root` مع توكنات محسوبة. أُضيف `StoreCart.tsx` لمسار `/store/cart` (`CartView` + `FloatingChatbot`).
- `StorefrontThemeRoot.tsx`: أُزيل فرع عدم `data-sf-root`؛ كل صفحات المتجر داخل `[data-sf-root][data-sf-skin="inner"]`، مع توكنات Modern fallback عند غياب إصدار منشور/الحمولة، وعدم فرض style أثناء تحميل الثيم المحقون من الخادم.
- `storefrontThemeHtml.ts`: أُزيل فرع عدم الحقن؛ `buildStorefrontThemeHead(null)` يبني توكنات Modern fallback (بلا `data-sf-version`)، و`injectStorefrontThemeHtml` يحقن دائماً لمسارات المتجر العامة.
- اختبارات Legacy استُبدلت باختبارات fallback Modern: `StorePublic.ui.test.tsx` (جديد)، تحديث `StorefrontThemeRoot.ui.test.tsx`، `storefrontThemeHtml.test.ts`، `BundleLanding.ui.test.tsx`، `ProductLanding.ui.test.tsx`، `StoreCategory.ui.test.tsx`، `StorefrontCart.ui.test.tsx`، و`ui.contract.test.ts`.

### التحقق
- `pnpm check`: 0 أخطاء.
- `pnpm test`: **108 ملف ناجح · 4 متخطى؛ 747 اختبار ناجح · 5 متخطى · 0 فاشل**.
- السكربتات الحية: `storefront-empty-store-check` 12/12، `public-payload-check` 11/11، `storefront-versions-check` 12/12، `seo-check` 9/9، `call-center-flush-check` 7/7، `orders-concurrency-check` 41/41، `storefront-concurrency-check` 13/13، `checkout-pricing-check` 6/6.
- `storefront-snapshots-audit`: 6 متاجر strict-valid، 46 إصدار strict-valid، 0 normalization drops.
- `storefront-legacy-migrate` dry-run: `candidates=0`، و`store-1` checksum ثابت (`86ca3e...fcbf`) وv41 · 41 إصدار · مسودة v546.
- grep: 0 استعمالات لـ`CatalogView` / `pages/Storefront` / `store-templates` / `StorefrontRenderer` / `Storefront.ui.test`، و0 إشارات لأفرع Legacy المحذوفة في `client`/`server`/`shared`.
- لا migration جديدة؛ لم يُلمس `store-1`.

### ملحق 7.2د — اختبار توازي `ensureDefaultStorefront`
- اختبار Vitest في `server/storeCreation.test.ts`: 10 استدعاءات متزامنة على متجر بلا إصدار تنتج إصداراً واحداً v1 + مسودة واحدة + سجل تدقيق واحد بلا أخطاء، ونداء لاحق لا ينفذ أي كتابة.
- تحقق حي في `scripts/storefront-concurrency-check.ts`: 10 استدعاءات متزامنة حقيقية على متجر probe بلا إصدار → `versions=1, versionNumber=1, drafts=1, audits=1` وcreated=true مرة واحدة، ثم نداء لاحق بلا كتابة (**17/17 PASS**).

## سجل 7.3 — خط أنابيب الصور (الدفعة 0 + 1 مكتملة، بانتظار الموافقة على 2 و3)

### قرارات المالك المعتمدة
- `sharp` موافق (مع `limitInputPixels` وقفل يشمل Windows وlinux-x64).
- SVG مرفوض نهائياً، وGIF مرفوض برسالة عربية ودية.
- لا تُحفظ الصورة الأصلية أبداً؛ تُحفظ نسخة معقمة بلا metadata (حد أقصى 2400px) + أحجامها.
- الشعار/favicon خارج النطاق الآن (ميزة لاحقة، بلا schema جديد).
- نسخة OG خاصة: 1200px JPEG ≤300KB.
- مسار الصور المولدة: `generated/<storeId>/...`.

### الدفعة 0 — tag + التبعية (commit `f84f194`)
- tag `pre-7.3` على `3ccad67`.
- `sharp@^0.35.6` أُضيف إلى `package.json`؛ `pnpm-lock.yaml` يضم `@img/sharp-win32-x64@0.35.6` و`@img/sharp-linux-x64@0.35.6` (مع libvips) للتحقق من Windows والإنتاج Linux.
- لا migration ولا تعديل schema.

### الدفعة 1 — المعالجة + StorageProvider + الرفع + ضغط المتصفح
**1) طبقة تخزين قابلة للتبديل (commit `53774e1`)**
- `server/storageProvider.ts`: واجهة `StorageProvider` (`put(key, data, contentType)`) مع مزود محلي (`file_storage`) ومزود Forge (presign PUT) للحفاظ على السلوك الحالي؛ لا اقتران جديد بـForge في المسارات الجديدة.
- `server/storage.ts`: `storagePut` القديم بقي بنفس اللاحقة العشوائية والروابط؛ أُضيف `storagePutExact` لكتابة مفتاح محدد بلا لاحقة (تحتاجه الأحجام القطعية). `/manus-storage` لم يُلمس ويستمر بخدمة الروابط القديمة.

**2) نواة معالجة الصور (commit `1bbb380`)**
- `shared/media/imageVariants.ts`: عقد مشترك `STANDARD_IMAGE_WIDTHS = [320,640,960,1600]`، `MAX_IMAGE_EDGE = 2400`، `OG_IMAGE_WIDTH = 1200`، `planImageWidths(W)` = كل الأحجام القياسية < W + W نفسها، ومولّدات أسماء `-w<W>.webp` / `-og-1200.jpg`.
- `server/media/imageProcess.ts`: كشف حقيقي بـmagic bytes (jpeg/png/webp/avif فقط)، رفض GIF/SVG يجي رسائل عربية، حد إدخال 10MB، حد 50MP و12000px بُعد (`limitInputPixels` + فحص IHDR لـPNG قبل libvips)، `failOn: "error"` للتالف؛ `.rotate()` ثم إخراج WebP بلا metadata (حذف EXIF/GPS/XMP/ICC)، master بحد 2400px، WebP q82، وOG بـ1200px JPEG مع حلقة جودة/تصغير حتى ≤300KB.
- `server/media/imageStore.ts`: يشتغل عبر semaphores (حد تزامن 2)، يكتب فقط الأحجام + OG بمفاتيح قطعية تحت `<prefix>/<ts>-<name>-<hash8>-<rand>/...` ولا يكتب الأصل أبداً؛ يرجع master URL وبيانات الأحجام/OG والأحجام الحقيقية للرسالة.

**3) ربط الرفع بالمعالجة (commit `b8c57e9`)**
- `products.create`: الصور تمر بالمعالجة (prefix `products/<userId>`)، `storagePut` لم يعد مستعملاً إلا للملف الرقمي؛ `imageUpload: { images, originalBytes, optimizedBytes }` يرجع للواجهة.
- `storefront.uploadAsset`: يخدم الكاتيغوري/العروض/أقسام القالب (prefix `storefront/<storeId>`) ويرجع `url/width/height/sizes/ogUrl/originalBytes/optimizedBytes`.
- `imageGeneration.ts`: `storeId` مطلوب، و`generated/<storeId>/...` عبر نفس المعالج؛ `landingGeneration` يمرر `storeId` ويستعمل MIME المرجع حسب الامتداد.
- `products.test.ts` حُدّث لفيلم PNG حقيقي صغير ولمفاتيح `-w8.webp` / `-og-1200.jpg` و`storagePutExact`.

**4) ضغط المتصفح + رسالة التاجر (commit `8e3e9a4`)**
- `client/src/lib/imageUpload.ts`: `prepareImageForUpload` يصغّر داخل 2400px (بلا تكبير) ويحوّل WebP بجودة 0.85→0.55 (مع JPEG fallback) حتى ≤3.5MB، ويرفض GIF/SVG/غير المدعوم و>40MB برسائل عربية، مع بقاء كل تحققات الخادم.
- استُعمل فـ`ProductCreate` (صور المنتج فقط؛ الملف الرقمي كما هو)، `Categories`، `Offers`، `BuilderPage`، `SectionSettingsDialog`.
- رسالة نجاح بعد الرفع: «تم ضغط الصورة: من X إلى Y» (المنتج يجمع الأصل المحلي مع `optimizedBytes` من الخادم).

**الاختبارات**
- `server/media/imageProcess.test.ts` (12): magic bytes، رفض SVG فيه script، GIF، تالف، bomb أبعاد PNG، حد الحجم، تدوير orientation، قاعدة الأحجام، حد 2400، OG ≤300KB، حذف EXIF/GPS ومقارنة التوقيعات، polyglot.
- `server/media/imageStore.test.ts` (2): كتابة الأحجام/OG فقط تحت prefix بلا أصل، وعدم كتابة شيء عند الرفض.
- `server/storageProvider.test.ts` (3): كتابة مفتاح قطعي، لاحقة legacy، رفض الخروج من الجذر.
- `client/src/lib/imageUpload.test.ts` (3): formatBytes/الرسالة، fitDimensions، رفض GIF/SVG/غير المدعوم/>40MB.
- `server/_core/imageGeneration.test.ts` (2): الكتابة عبر `generated/<storeId>/` ورفض `storeId` غير الصالح.

**نتائج التحقق**
- `pnpm check`: 0 أخطاء.
- `pnpm test`: **113 ملف ناجح · 4 متخطى؛ 770 اختبار ناجح · 5 متخطى · 0 فاشل**.
- لم يُلمس `store-1`؛ لا migration ولا تغيير في بنية DB.

**متبقٍ بعد الدفعة 1 (حُدّث بعد قرارات المالك)**
- ~~الدفعة 2~~ أُنجزت (انظر سجل "إصلاح الأمن + الدفعة 2" أدناه).
- **الدفعة 3 استُبدلت بقرار المالك**: لا backfill ولا manifest (لا يوجد تجار حقيقيون والصور القديمة تجريبية). البديل: قياس Lighthouse قبل/بعد على باقة وفئة بصورة ثقيلة (PNG 2.36MB) مرفوعة عبر الخط الجديد بمتجر probe — **لم يُنفَّذ بعد**.
- الصور القديمة تبقى `<img src>` عادي بلا `srcset` (لا تطابق نمط `-w<W>.webp`).
- OG مخزن لكل صورة جديدة ووُصل بـ`seo.ts` في الدفعة 2.
- الصورة المولدة بالذكاء الاصطناعي أصبحت WebP master؛ استدعاء Forge للمرجع يستعمل MIME حسب الامتداد.

## سجل 7.6 — بنود صغيرة (لم يبدأ)

### بيانات ميتة في `stores` (مؤجلة بموافقة)
- **تصحيح 2026-12-26 (8.4):**
  - `stores.templateId`: بيانات قديمة ميتة بعد تقاعد Legacy في 7.2د؛ لا يقرأها عرض المتجر أو محرر القالب (ما زال `stores.create`/`StoreCreate` القديمان يكتبانها عند إنشاء المتجر فقط). مرشّحة للحذف لاحقاً عبر migration منفصلة وبموافقة صريحة.
  - `stores.aiStyleConfig`: **لم يكن ميتاً فعلياً** — استُخدم في 8.3 لتخزين `storePublicSettings` (بيانات الاتصال والصفحات القانونية) كـJSON. في 8.4 نُقلت هذه البيانات إلى العمود المخصص `stores.storePublicSettings` (migration `0070_store_public_settings` مولّدة وغير مطبقة بانتظار الموافقة). بعد تطبيق الهجرة يصبح `aiStyleConfig` ميتاً مجدداً، ويبقى محفوظاً حتى موافقة منفصلة على حذفه (يُبقي إمكانية التراجع).
  - لا يُحذف أي عمود الآن ولا تُنفَّذ أي migration إضافية في هذا البند.

### بند أمني عالي الأولوية — رفوعات واتساب و`/manus-storage` (أُصلح مبكراً في 7.3 — انظر `docs/defect-log.md`)
- التدقيق القرائي الأصلي سُجّل فـ`docs/defect-log.md`، وأُصلح قبل الدفعة 2 (commits `095c0c9`, `d26639e`, `353ff97`):
  - `/api/upload-whatsapp-media`: تحقق أن `orderId` يخص المتجر (`verifyWhatsAppOrder` → `getStoreOrderForMedia` بشرط `storeId`)، حد تدفق 16MB أثناء البث، rate limit 30/10د، allowlist magic bytes، وصور الشات عبر `imageProcess`.
  - `/api/upload-whatsapp-media-agent`: المصادقة عبر `resolveCallCenterOrderForMedia` + نفس الحدود + rate limit.
  - `/manus-storage`: `X-Content-Type-Options: nosniff` على كل الردود، Content-Type من allowlist (jpeg/png/webp/avif/pdf)، وغيرها `application/octet-stream` + `Content-Disposition: attachment` + `Content-Security-Policy: sandbox`؛ المفاتيح المحمية 404.
- **بنود مفتوحة مؤجلة**: `pnpm audit` (72 تحذيراً قائماً، 0 على sharp) وفيديو واتساب الذي يُخدم attachment/octet-stream بسياسة الأمان الجديدة؛ كلاهما مسجل فـ`docs/defect-log.md`.

## سجل 7.3 — إصلاح الأمن + الدفعة 2 (مكتمل بانتظار تقرير المالك)

### وسم وسجل العيوب
- tag `phase-7.2-complete` على `14a7703` (المالك أجّل الفحص اليدوي للنهاية؛ الأدلة آلية فقط).
- `docs/defect-log.md` أُنشئ بجدول: التاريخ/المصدر/المسار/الوصف/الخطورة/الحالة؛ سُجّلت فيه ثغرات التدقيق وحالتها بعد الإصلاح، إضافة إلى تحذيرات `pnpm audit` القائمة وملاحظة فيديو واتساب.

### إصلاح الأمن (قبل الدفعة 2)
**أ) `/manus-storage` (commit `095c0c9`)**
- `X-Content-Type-Options: nosniff` على كل الردود (نجاح/خطأ/404/redirect/Forge).
- Content-Type من allowlist للامتدادات: `jpg/jpeg` → image/jpeg، `png` → image/png، `webp` → image/webp، `avif` → image/avif، `pdf` → application/pdf (inline).
- أي امتداد آخر: `application/octet-stream` + `Content-Disposition: attachment` + `Content-Security-Policy: sandbox` (HTML/SVG/JS/XML لا تُخدم inline أبداً).
- استُبدل `res.sendFile` ببث محلي مباشر بترويسات مضبوطة؛ وفي وضع Forge يُمرَّر الكائن عبر التطبيق بنفس الترويسات (بلا redirect قد يفتح HTML بتوقيع S3).
- المفاتيح المحمية (`digital-products/*`) تبقى 404.
- `Cache-Control: public, max-age=31536000, immutable` فقط للمفاتيح المطابقة لنمط الأحجام الفريدة (`<base-with-hash8-rand6>-w<W>.webp` أو `-og-1200.jpg`)؛ غيرها `public, max-age=0`.

**ب) رفوعات واتساب (commit `d26639e`)**
- **جرد الميزة الفعلي**: الواجهة في `ForShip.tsx` و`AgentForShip.tsx` عبر `FileUpload` ترفع صوراً + فيديوهات لإرسالها للزبون عبر واتساب؛ الإرسال الحالي (`sendCallCenterMediaToWhatsApp`) يصنّف الفيديو بامتداد والبقية كصورة. لا PDF ولا صوت ولا مستندات إدارية → خارج النطاق عمداً.
- **allowlist بالـmagic bytes** (`server/whatsappMedia.ts`): صور JPEG/PNG/WebP/AVIF؛ فيديو MP4 (ftyp brands موثوقة) وWebM (EBML+webm)؛ رفض HTML/SVG/GIF وغيرها برسائل عربية. حد الصورة 10MB، الفيديو 15MB.
- **حد أثناء البث**: `parseFormData(req, { maxBytes: 16MB })` يعدّ البايتات أثناء `data` ويرفض بـ`PayloadTooLargeError` (413) بمجرد التجاوز، يزيل المستمع وينزع الباقي دون تخزينه؛ لا ينتظر نهاية الطلب.
- **ملكية الطلب**: `verifyWhatsAppOrder(store.id, orderId)` يستعمل `getStoreOrderForMedia(storeId, orderId)` (شرط storeId) ويرجّع 404 عند طلب متجر آخر؛ مسار الوكيل يبقى على `resolveCallCenterOrderForMedia`.
- **rate limit**: 30 رفعاً/10 دقائق للمالك (user+store) وللوكيل (agentId)؛ 429 برسالة عربية.
- **صور الشات عبر imageProcess**: تُحفظ الأحجام المعقمة + OG، ويرجع URL نسخة OG JPEG 1200px (≤300KB) لتوافق واتساب؛ الفيديو يُخزن بـ`storagePut` (غير صورة).
- تم تحديث `accept` و`FileUpload` إلى `image/jpeg,image/png,image/webp,video/mp4,video/webm` والنص الإرشادي إلى «PNG, JPG, WebP, MP4 مدعومة».

**ج) سكربت فحص التخزين (commit `353ff97`)**
- `scripts/scan-storage-dangerous-extensions.ts`: قراءة فقط، يمسح `.html .htm .svg .js .xml` تحت `LOCAL_STORAGE_ROOT` (يدعم `--json` و`--root`).
- النتيجة الحالية على `file_storage`: **0 ملفات بامتدادات خطرة**.

**د) الاختبارات الأمنية**
- `server/storageProxy.test.ts`: HTML/SVG/JS/XML → attachment+sandbox+octet-stream+nosniff؛ jpg/jpeg/png/webp/avif/pdf → Content-Type الصحيح بلا attachment؛ nosniff على 400/404؛ immutable فقط للمفاتيح الفريدة (`generic` يبقى max-age=0).
- `server/whatsappMedia.test.ts`: قبول JPEG/PNG/WebP/MP4/WebM، رفض HTML/SVG/GIF، رفض orderId لمتجر آخر (404)، صور عبر imageProcess ترجع OG JPEG، فيديو عبر storagePut، رفض التجاوز أثناء البث دون انتظار نهاية الطلب (resume + لا تخزين إضافي)، وparsing multipart عادي.
- اختبار حارس: `server/media/imageStorageGuard.test.ts` يفشل إذا ظهر `storagePut(` خارج القائمة المسموحة (delivery PDF، products ملف رقمي، whatsappMedia فيديو) + `storagePut` يرفض runtime أي `content-type: image/*` بأي مكان خارج imageStore.

### تحققات إضافية (من طلب المالك)
- **(أ) ICC Display P3 → sRGB**: اختبار في `imageProcess.test.ts` ينشئ صورة P3 موسومة بـICC (`withIccProfile("p3")`)، يعالجها، يتحقق أن كل المخرجات بلا ICC وبفضاء `srgb`، وأن قيم البكسل (200,50,40) بقيت ضمن ±4.
- **(ب) حارس `storagePut`**: أعلاه.
- **(ج) Safari fallback**: `client/src/lib/imageUpload.safari.ui.test.ts` (jsdom) يحاكي متصفحاً يرجع `image/jpeg` عند طلب WebP → `prepareImageForUpload` يعيد `image/jpeg` بامتداد `.jpg` ويرسم خلفية بيضاء؛ ومسار WebP السليم يعيد `.webp`.
- **(د) sharp/audit**: `sharp@0.35.6` منشور `2026-11-28T19:02:33.435Z` (أكثر من 14 يوماً قبل 2026-12-23). `pnpm audit`: **0 تحذيرات على sharp@0.35.6**؛ الإجمالي 72 تحذيراً قائماً في تبعيات أخرى (11 low · 30 moderate · 24 high · 7 critical، منها 22 في الإنتاج) — لم تُلمس في 7.3 وسُجّلت كبند منفصل فـ`docs/defect-log.md`.

### الدفعة 2 — ResponsiveImage + OG + LCP + كاش
- `client/src/components/ResponsiveImage.tsx`: `buildResponsiveSrcSet` يصدر `srcset` **فقط** إذا طابق الرابط نمط `-w<W>.webp` (الأحجام = القياسية الأصغر + W نفسها)؛ الروابط القديمة تعود `<img>` عادي بلا `srcset/sizes`. يدعم `sizes/width/height/loading/decoding/fetchpriority`.
- ربط المكوّن: قوالب Modern/Minimal/Bold/Boutique (بطاقات المنتجات، الهيرو، بطاقات الفئات)، `OfferSection`، `ProductLanding` (الصورة الرئيسية eager + decoding=async + width/height، والمصغرات lazy)، `BundleLanding` (الرئيسية eager + عناصر الباقة)، `StoreCategory`، `CartView`، `Checkout`، `CheckoutUpsellPopup`، `DirectCodOrderForm`، `DigitalOrderForm`.
- **OG في `server/seo.ts`**: `ogImageUrl(url)` يحوّل master المعالج إلى `<base>-og-1200.jpg`؛ طُبّق على `SeoModel.image` (og:image/twitter:image) للمنتج/الباقة/الفئة بينما JSON-LD يحتفظ بروابط master؛ الروابط القديمة لا تتغير.
- **كاش immutable**: مطبق ومختبر فـ`/manus-storage` للأحجام ذات الاسم الفريد فقط.
- **LCP**: صور المنتج/الباقة الرئيسية والهيرو `loading="eager" decoding="async"`؛ `fetchPriority` خلف مفتاح واحد معطّل افتراضياً (انظر الملحق أدناه)؛ بقية الصور lazy.
- اختبارات: `ResponsiveImage.ui.test.tsx` (4)، `seo.test.ts` (+1 لعقد OG)، وتحديثات UI tests القائمة (12 ملفاً/49 اختباراً ناجحاً).

### التحقق النهائي
- `pnpm check`: 0 أخطاء.
- `pnpm test`: **117 ملف ناجح · 4 متخطى؛ 801 اختبار ناجح · 5 متخطى · 0 فاشل**.
- `scripts/scan-storage-dangerous-extensions.ts`: 0 ملفات خطرة.
- لا migration ولا تعديل schema؛ لم يُلمس `store-1`.
- **الدفعة 3 (المستبدلة)**: قياس Lighthouse قبل/بعد على باقة وفئة بصورة PNG 2.36MB مرفوعة عبر الخط الجديد بمتجر probe — **انتقلت لـ7.7** ولم تُنفَّذ في 7.3.

## ملحق 7.3 — التعديلات النهائية قبل وسم `phase-7.3-complete`

### `/manus-storage` — `res.sendFile` مع Range/ETag/HEAD/304
- أُعيد خدمة الملفات المحلية عبر `res.sendFile` مع ضبط `Content-Type`/`Cache-Control`/`nosniff`/attachment/CSP **قبله**؛ Express `send` يحافظ على الترويسات المضبوطة مسبقاً ويضيف `Content-Length` و`Accept-Ranges` و`Range` (206/416) و`ETag`/`Last-Modified` (304) ودعم `HEAD`.
- وضع Forge يمرَّر عبر التطبيق بنفس الترويسات مع تمرير `Range` و`206`/`Content-Range`/`Accept-Ranges`/`ETag`/`Last-Modified` من الأعلى (بلا redirect قد يفتح HTML بتوقيع S3).
- allowlist الخدمة أُضيف لها `.mp4 → video/mp4` و`.webm → video/webm` (فيديو واتساب المتحقق منه بالـmagic bytes والمخزن تحت `whatsapp-media/`) مع `nosniff` ودعم Range.
- اختبارات `storageProxy.test.ts` (44): Content-Length/HEAD/ETag/Last-Modified/304/If-Modified-Since/Range 206 لفيديو mp4، Content-Type/accept-ranges لـwebm، وبقاء HTML/SVG attachment+sandbox+nosniff.

### حد البث 413 — إغلاق الاتصال
- `parseFormData` عند التجاوز يزيل المستمعين و`pause()` بلا `resume()`/تخزين الباقي.
- مسارا رفع واتساب يردّان 413 مع `Connection: close` ثم `req.destroy()` بعد `finish`؛ اختبار HTTP تكاملي في `server/fileUpload.test.ts` يثبت 413 + `connection: close` مع جسم 8KB وحد 1KB.

### `fetchPriority="high"` — مفتاح واحد معطّل افتراضياً
- `client/src/lib/perfFlags.ts`: `ENABLE_LCP_FETCH_PRIORITY_HIGH = import.meta.env.VITE_LCP_FETCH_PRIORITY_HIGH === "1"` و`LCP_FETCH_PRIORITY` المشتق منه؛ الافتراضي `undefined`.
- استُبدل `fetchPriority="high"` في `ProductLanding` و`BundleLanding` وهيرو القوالب الأربعة بـ`fetchPriority={LCP_FETCH_PRIORITY}`؛ القياس السابق (6.28→8.21s) يمنع اعتباره افتراضياً قبل قياس 7.7.
- اختبارات: `perfFlags.test.ts` (المفتاح معطّل افتراضياً) + `ProductLanding.ui.test.tsx` (صورة المنتج الرئيسية `loading="eager"` وبلا `fetchpriority` افتراضياً).

### جدول `sizes` لكل مكان استعمال مع التبرير

| المكان | قيمة `sizes` | التبرير |
|---|---|---|
| `ProductLanding` الصورة الرئيسية | `(max-width: 1024px) 100vw, 560px` | عمود الشبكة الأيمن ~560px على lg، وعرض كامل تحته؛ `width/height=1024` يطابق `aspect-square` |
| `ProductLanding` المصغرات | `72px` | مربع `size-18` = 72px |
| `BundleLanding` الصورة الرئيسية | `(max-width: 1024px) 100vw, 600px` | عمود البطاقة ~600px على lg وبعرض كامل على الموبايل |
| `BundleLanding` مصغرات العناصر | `56px` | مربع `size-14` = 56px |
| `ModernStorefront` بطاقة منتج | `(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw` | شبكة 2/3/4 أعمدة |
| `ModernStorefront` هيرو | `100vw` | صورة خلفية بعرض الشاشة |
| `ModernStorefront` بطاقة فئة | `(max-width: 640px) 50vw, 25vw` | شبكة فئات 2 موبايل / 4 سطح |
| `MinimalStorefront` بطاقة منتج | `(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw` | شبكة 2/3/4 أعمدة |
| `MinimalStorefront` بطاقة فئة | `(max-width: 640px) 50vw, 25vw` | شبكة فئات 2/4 |
| `BoldStorefront` هيرو | `100vw` | صورة خلفية بعرض الشاشة |
| `BoldStorefront` بطاقة منتج | `(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 40vw` | بطاقة أفقية بعمود/عمودين، الصورة ~44% من البطاقة (تقديري متحفظ) |
| `BoldStorefront` بطاقة فئة | `(max-width: 640px) 50vw, 25vw` | شبكة فئات 2/4 |
| `BoutiqueStorefront` صورة الهيرو | `(max-width: 1024px) 100vw, 560px` | عمود الهيرو الأيمن ~560px على lg |
| `BoutiqueStorefront` بطاقة منتج | `(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw` | شبكة 2/3/4 أعمدة |
| `BoutiqueStorefront` بطاقة فئة | `(max-width: 640px) 50vw, 25vw` | شبكة فئات 2/4 |
| `OfferSection` بطاقة باقة | `(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw` | بطاقات باقات 1/2/3 أعمدة |
| `StoreCategory` بطاقة منتج | `(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw` | شبكة 2/3/4 أعمدة |
| `CartView` صورة السطر | `88px` | مربع `size-22` = 88px |
| `Checkout` ملخص الطلب | `40px` | مربع `size-10` = 40px |
| `CheckoutUpsellPopup` صورة/خلفية العرض | `(max-width: 640px) 100vw, 480px` | مودال أقصى عرض ~480px |
| `CheckoutUpsellPopup` مصغرات | `64px` | `h-16 w-16` = 64px |
| `DirectCodOrderForm` أيقونة المنتج | `48px` | `size-12` = 48px |
| `DigitalOrderForm` أيقونة المنتج | `40px` | `size-10` = 40px |

### مخاطر/إغلاق
- سُجّل في `docs/pre-launch-checklist.md`: (أ) وسائط الإنتاج من أصل منفصل بلا كوكيز مع `nosniff`/`Content-Disposition` على الكائن وCDN؛ (ب) تدقيق التبعيات (72 تحذيراً: 11 low · 30 moderate · 24 high · 7 critical؛ 22 إنتاج) مع تصنيف قابلية وصول ومعايير إغلاق.
- `docs/defect-log.md` حُدّث: ملاحظة فيديو واتساب أُغلقت بـ`mp4/webm`+Range؛ بند `pnpm audit` يبقى مفتوحاً بأولوية عالية منفصلة.
- التحقق بعد التعديلات النهائية: `pnpm check` 0 أخطاء؛ `pnpm test`: **119 ملف ناجح · 4 متخطى؛ 807 اختبار ناجح · 5 متخطى · 0 فاشل**.
- tag `phase-7.3-complete` يُنشأ بعد هذا الـcommit ويُرفع؛ قياس الأداء (Lighthouse + أثر fetchPriority) انتقل رسمياً لـ7.7.

## سجل 7.7 — اختبارات E2E بمتصفح حقيقي + قياس الأداء (مكتمل بانتظار التقرير)

### الاعتماديات والبنية
- `playwright@1.65.2` أُضيف كـdevDependency (نُشر 2026-12-01، أقدم من 14 يوماً في 2026-12-23) مع تنزيل Chromium وWebKit (`pnpm exec playwright install chromium webkit`).
- `pnpm audit`: **0 تحذيرات على playwright**؛ إجمالي التحذيرات القائمة لم يتغير (72: 11 low · 30 moderate · 24 high · 7 critical — منها 22 إنتاج، بند منفصل).
- أمر مستقل `pnpm e2e` = `tsx e2e/run.ts`؛ **لا يدخل في `pnpm test`/Vitest** (ملفات `e2e/*.ts` ليست `*.test.ts`).
- `e2e/`:
  - `run.ts`: يرفع سيرفر التطوير على منفذ اختباري `E2E_PORT` (افتراضي 3617) بقاعدة التطوير فقط (يرفض قاعدة لا يحتوي اسمها `dev`)، يبني fixtures، يشغّل السيناريوهات ثم القياس، ثم يحذف في `finally` كل متاجر `e2e-*` (بيانات DB + ملفات `file_storage`) متحققاً من 0 بقايا وعدم تغير checksum لـ`store-1` (قبل/بعد `f0d44fab77f2`، 41 نسخة/10 منتجات/37 طلباً). يستعمل Chromium مع `--no-proxy-server` و`--host-resolver-rules` لـ`*.localtest.me` لتجنب اعتماد DNS الخارجي.
  - `db.ts`: fixtures عبر SQL مباشر (متجر + نسخة منشورة v1 Modern + مسودة v1، منتجات/صور/فئات/عروض/طلبات/وكلاء Call Center)، تنظيف شامل لكل جداول `storeId` + الجداول الفرعية + المستخدمين + ملفات التخزين، وتحقق 0 بقايا؛ إعادة محاولة للأخطاء الشبكية العابرة.
  - `scenarios.ts`: السيناريوهات المستقلة (أ–ح) على متاجر منفصلة، مع حفظ `trace.zip` + `failure.png` + `error.txt` عند أي فشل تحت `e2e-artifacts/<run>/...` (مجلد **ignored**، غير مرفوع إلى git).
  - `fixtures.ts`: PNG ضجيج 930×900 بحجم **2,516,036 بايت (~2.4MiB)** وJPEG 930×900 مع EXIF GPS؛ وتحقّق من EXIF/GPS في المخزّن.
  - `perf.ts`: قياس عبر CDP (Network.emulateNetworkConditions Slow 4G: 150ms RTT · 200KB/s down · 93.75KB/s up + Emulation.setCPUThrottlingRate=4؛ viewport 390×844 DPR1؛ LCP عبر PerformanceObserver؛ بايتات صور `/manus-storage/` عبر Network.loadingFinished) على وضعين: `dev` (سيرفر التطوير tsx+Vite) و`production` (`pnpm build` + `node dist/index.js`). المقارنة قبل/بعد عبر `git worktree` عند الوسم `pre-7.3` (مع junction لـnode_modules ونسخ `.env` وملفات JSON المطلوبة في `file_storage` المؤقت) ثم HEAD؛ وA/B عبر worktree ثانٍ عند HEAD مبني بـ`VITE_LCP_FETCH_PRIORITY_HIGH=1`.
  - `package.json`: `"e2e": "tsx e2e/run.ts"` و`"e2e:perf:prod": "cross-env E2E_PERF_MODE=production tsx e2e/run.ts"`؛ `.gitignore`: `e2e-artifacts/`.
  - شبكة/DB: إعادة محاولات للأخطاء العابرة (بما فيها تنظيف `finally`)، وحصر `*.localtest.me` عبر `--host-resolver-rules` في Chromium.

### نتائج السيناريوهات (آخر تشغيل كامل: `e2e-artifacts/20261224072518-8mx9/results.json`)
- **A — إنشاء متجر جديد**: إنشاء عبر واجهة `/stores/new` (قالب قديم للاختيار لكن السيرفر يبذّر Storefront) → `storefront_versions` v1 واحدة `templateKey=modern`، مسودة v1 Modern، الرئيسية `http://<slug>.localtest.me:3617/` ترجع 200 وتعرض هيرو Modern و`<meta name="sf-theme-active" data-sf-version="1">` + `#sf-theme-tokens` بألوان Modern. (PASS)
- **B — رفع صور ثقيلة (Chromium + WebKit)**: إنشاء منتج عبر `/products/create` برفع PNG 2.4MB + JPEG فيه EXIF GPS؛ الرسالة الظاهرة: «تم ضغط الصورة: من 3.1MB إلى 1022KB»؛ صورتان مخزنتان master WebP (`-w930.webp` بـ542KB و504KB) بلا EXIF وبلا علامات GPS، مع وجود OG JPEG؛ صفحة المنتج الرئيسية `<img>` فيها `srcset` بـ320w/640w/930w و`sizes="(max-width: 1024px) 100vw, 560px"` و`loading="eager"`؛ ورفع JPEG الخام (مع GPS) عبر `storefront.uploadAsset` يعيد WebP بلا EXIF/GPS. PASS على المحركين.
- **C — طلب COD كامل + أخطاء عربية**: تجاوز التحقق الأصلي ليصل الطلب للخادم؛ الأخطاء المعروضة: الاسم «اكتب اسمك الكامل (حرفان على الأقل).»، الهاتف «رقم الهاتف غير صالح. يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام.»، الولاية «اختر الولاية.»، البلدية «اختر البلدية.» (لا JSON خام). ثم طلب صالح → رسالة «تم تسجيل طلبك بنجاح»، صف طلب `fulfillmentStatus=new` و`paymentMethod=cod` بعنصر واحد. (PASS بعد إصلاح `c00cd4e`)
- **D — Call Center (390px) + pagehide**: تسجيل دخول وكيل حقيقي، بطاقة الطلب على عرض 390px، «تأكيد الطلب» → حوار «تأكيد الإجراء» → «نعم، تأكيد» → ظهور «سيُطبَّق «تأكيد» خلال 10 ثانية — سيُرسَل فورًا عند مغادرة الصفحة.»؛ بعد `page.goto('about:blank')` (pagehide) تغيّرت الحالة في DB إلى `confirmed` خلال **2252ms** وانخفض المخزون 10→9. (PASS)
- **E — اللون الأساسي + النشر + الانتشار**: من `/store/editor` تغيير `--sf-color-primary` إلى `#C81E1E` ثم «نشر» → نسخة منشورة v2 تحتوي `theme.colors["--sf-color-primary"]=#C81E1E`؛ صفحات المنتج/السلة/الدفع تعرض `--sf-color-primary: #C81E1E` و`--sf-color-primary-hover: #A01818` وزر الإرسال/المراجعة/التأكيد بخلفية `rgb(200, 30, 30)`؛ `<style id="sf-theme-tokens">` يحمل اللون الجديد. (PASS بعد إصلاح `93aeaf5`)
- **F — رفض HTML/SVG وترويسات `/manus-storage`**: `storefront.uploadAsset` و`products.create` يرفضان HTML وSVG بـHTTP 400 ورسائل عربية («صيغة الصورة غير صالحة.» / «صور SVG غير مدعومة...» / «صيغة صورة غير مدعومة.») دون كتابة ملفات أو صف منتج؛ وملفات `.html`/`.svg` عبر `/manus-storage` تُخدم بـ`X-Content-Type-Options: nosniff` و`Content-Type: application/octet-stream` و`Content-Disposition: attachment` و`Content-Security-Policy: sandbox`. (PASS)
- **G — regression لـ`c00cd4e` (لا طلب متروك بعد النجاح)**: استجابة `orders.createCod` أُخّرت 1.5 ثانية بعد معالجة الخادم (مع تعطيل `noValidate`/تعبئة سريعة) لضمان محاولة المؤقّت القديم؛ النتيجة: **0 استدعاءات `orders.saveAbandoned` بعد الإرسال**، **0 صفوف `fulfillmentStatus=abandoned`** لنفس الهاتف، وصف واحد `new` فقط. (PASS)
- **H — regression لـ`93aeaf5` (أول رسم بلون الثيم)**: تأخير استجابة `storefront.publicConfig` 2.5 ثانية + مراقبة MutationObserver/rAF لأول ظهور لـ`[data-sf-root]`؛ أول عيّنة (phase=`mutation`) أعطت `--sf-color-primary=#C81E1E` و`--sf-color-primary-hover=#A01818` و`spinnerColor=rgb(200, 30, 30)` و`inlineStyle=""` (أي أن تلوين أول رسم جاء من ترويسة الخادم لا من الافتراضي ولا من inline بعد الاستعلام)؛ `#sf-theme-tokens` يحمل اللون الجديد ولا يحمل افتراضياً. (PASS)

### قياس الأداء (CDP: Slow 4G + 4x CPU، 390×844 DPR1) — dev مقابل production

**آخر تشغيل dev**: `e2e-artifacts/20261224072518-8mx9/` · **آخر تشغيل production**: `e2e-artifacts/20261224071942-4u34/` (الأمر `pnpm e2e:perf:prod`؛ بنى `pnpm build` ثم `node dist/index.js`، مع worktree لـ`pre-7.3` وآخر لـHEAD عالي الأولوية؛ زمن كل build ~22–23 ثانية).

| الصفحة | pre-7.3 LCP (dev) | HEAD LCP (dev) | pre-7.3 LCP (prod) | HEAD LCP (prod) | صور dev (pre→HEAD) | صور prod (pre→HEAD) |
|---|---|---|---|---|---|---|
| المنتج `/p/:id` | 23,136ms | 12,108ms | 16,560ms | **6,140ms** | 2,516,344B → 274,210B | 2,516,344B → 273,558B |
| الباقة `/b/:slug` | 21,928ms | 11,688ms | 16,484ms | **6,496ms** | 2,516,344B → 274,210B | 2,516,344B → 273,558B |
| الفئة `/store/category/:slug` | 20,680ms | 9,164ms | 16,088ms | **3,792ms** | 2,516,344B → 41,746B | 2,516,344B → 41,102B |

- **الفرق dev → production**: LCP قبل-7.3: المنتج 23,136→16,560ms (−28.4%) · الباقة 21,928→16,484ms (−24.8%) · الفئة 20,680→16,088ms (−22.2%). LCP بعد (HEAD): المنتج 12,108→6,140ms (−49.3%) · الباقة 11,688→6,496ms (−44.4%) · الفئة 9,164→3,792ms (−58.6%). سبب الفرق: dev يخدم JS غير مبنية عبر Vite وتحويلات على الطلب؛ production يخدم أصولاً مبنية/مضغوطة/مخزّنة (immutable)، بينما بايتات الصور شبه ثابتة (فرق 0.2–1.5% فقط سببه ضجيج PNG/WebP المُعاد توليده في كل تشغيل؛ صور pre-7.3 = 2,516,344B بالضبط).
- **قبل/بعد في production**: المنتج LCP −62.9% والصور −89.1%؛ الباقة LCP −60.6% والصور −89.1%؛ الفئة LCP −76.4% والصور −98.4%. CLS: 0 للمنتج/الباقة و0.0003 للفئة. (1 تشغيل/صفحة قبل/بعد؛ A/B 3/حالة).
- **A/B `fetchPriority=high` على صورة المنتج** (3 تشغيلات متناوبة/حالة، خاصية high موجودة فقط في نسخة high):
  - dev: off `[12176, 12364, 12308]` وسيط **12,308ms**؛ high `[12196, 12272, 12300]` وسيط **12,272ms** (تحسّن 0.29% — دون عتبة 3% وبلا اتساق مع جلسات سابقة سجلت تراجعاً).
  - production: off `[6076, 6252, 6444]` وسيط **6,252ms**؛ high `[6236, 6316, 6408]` وسيط **6,316ms** (**−1.02% أسوأ**).
  - **القرار: إبقاء `fetchPriority=high` معطلاً** (`VITE_LCP_FETCH_PRIORITY_HIGH` افتراضي 0/غير مضبوط، لا تعديل على `perfFlags.ts`).

### العيوب المكتشفة والمُصلحة (commits منفصلة)
- **`c00cd4e` — COD abandoned race**: `DirectCodOrderForm` كان مؤقّت حفظ الطلب المتروك يستطيع الانطلاق بعد نجاح الطلب فيزرع صف `abandoned` وهمياً لنفس الهاتف؛ أُغلق بحارس `orderPlacedRef` + `confirmed` + `createOrder.isPending`. مُسجل في `docs/defect-log.md` مع trace/لقطة (`e2e-artifacts/.../C-cod-order-ar-errors`).
- **`93aeaf5` — أولوية محدد CSS للثيم**: `[data-sf-root]` المحقون من الخادم كان يتعادل مع محدد الجسر الأساسي فيفوز الأخير عند تأخره؛ صار `[data-sf-root][data-sf-root]` مع تحديث `storefrontThemeHtml.test.ts`. مُسجل في `docs/defect-log.md` مع trace/لقطة (`e2e-artifacts/.../E-ce-color-publish`).

### التحقق النهائي (بعد إعادة القياس والإصلاحات)
- `pnpm check`: 0 أخطاء.
- `pnpm test`: **119 ملف ناجح · 4 متخطى؛ 807 اختبار ناجح · 5 متخطى · 0 فاشل**.
- `pnpm e2e`: **9/9 سيناريوهات PASS + قياس dev + A/B**؛ التنظيف: 12 متجر e2e حُذفت، **0 بقايا**، `store-1` checksum قبل/بعد متطابق (`f0d44fab77f2...`)؛ المدة ~351 ثانية. الأدلة: `e2e-artifacts/20261224072518-8mx9/` (ignored).
- `pnpm e2e:perf:prod`: **production build + قياس قبل/بعد + A/B** ناجح؛ 2 متاجر probe حُذفت، 0 بقايا، `store-1` دون تغيير؛ الأدلة: `e2e-artifacts/20261224071942-4u34/` (ignored).
- **ملاحظات/حدود**: قاعدة التطوير بعيدة فتحدث انقطاعات DNS/شبكة عابرة؛ عولجت بإعادة محاولات (بما فيها `finally` للتنظيف) وحصر `*.localtest.me` في Chromium. القياس على سيرفر التطوير/الإنتاج المحليين مع قاعدة تطوير بعيدة، وليس Lighthouse ميداني/CDN إنتاجي. سيناريو B على WebKit يحتاج مهلة أطول لأول تجميع Vite البارد. مجلد `e2e-artifacts/` غير مرفوع. لا migration ولا تعديل schema ولا لمس لـ`store-1`.

## سجل 7.8 — تدقيق التبعيات (خطة فقط، بانتظار الموافقة)

### تحققات من 7.7
- **(أ) checksum `store-1`:** تشغيل `pnpm exec tsx scripts/storefront-legacy-migrate.ts` (dry-run، قراءة فقط): `candidates=0`، المتاجر الستة `skip_has_versions` أو `skip_protected`، و`store-1` (id 30001) `86ca3eb30444ce0db2dc639c0acbd5c710976ff3148793c3da16737d987ffcbf` ثابت قبل/بعد (Bold v41 · 41 إصدار · مسودة v546). الفرق عن `f0d44fab77f2…` في 7.7 سببه **اختلاف دالة الحساب لا تغيّر بيانات**: سكربت الترحيل يهش `{storeRows, versions, drafts}` فقط (`scripts/storefront-legacy-migrate.ts:84-111`) بينما `e2e/db.ts:349-395` يضيف `products` و`orders` إلى التجزئة؛ تشغيل E2E في `e2e-artifacts/20261224074520-25j8` أعطى `f0d44fab77f2` مع `versions=41 products=10 orders=37`. لم يتغير شيء فعلياً.
- **(ب) إثبات G/H:** أُعيد الإصلاحان مؤقتاً محلياً بلا commit (`c00cd4e` في `DirectCodOrderForm.tsx` و`93aeaf5` في `shared/storefront/themeResolve.ts`) ثم شُغّل `E2E_ONLY="g,h" E2E_SKIP_PERF=1 pnpm e2e` (نتيجة `e2e-artifacts/20261224074520-25j8`):
  - **G فشل:** `saveAbandoned was called 1 time(s) after successful submit.`
  - **H فشل:** `First paint --sf-color-primary was "#0b5b43" (phase=mutation, at=3095ms); expected #C81E1E.` (وفشل E أيضاً بنفس سبب H: `Cart page primary var is "#0b5b43"`)
  - التنظيف: `stores=7 leftovers=0 store1Unchanged=true`؛ ثم `git checkout --` أعاد الملفين والحالة نظيفة (`1fed575`).

### نتيجة التدقيق (2026-12-24)
- `pnpm audit`: **73 تحذيراً** — 11 low · 31 moderate · 24 high · 7 critical (JSON: 71 advisory فريداً).
- `pnpm audit --prod`: **23 تحذيراً** — 6 low · 5 moderate · 11 high · 1 critical.
- حرجة/عالية في الإنتاج: `proxy-addr` (critical، عبر express)، `body-parser` (عبر express)، `axios` + `follow-redirects`×3، `drizzle-orm`، `mysql2`، `zod`، `dompurify`/`es-toolkit`/`parse5` (عبر streamdown ← mermaid/rehype-raw).
- حرجة/عالية في dev فقط: `vite` (7.3.6 مباشر + 5.4.21 عبر vitest)، `vitest`، `tinypool`×2، `cross-spawn`×3، `source-map-js`، `undici`×7.
- `sharp@0.35.6` نظيف؛ `store-1` لم يُلمس ولا migration.
- تسجيل بند الأداء (waterfall صفحة المنتج + تجربة حقن بيانات المنتج في HTML) أُضيف في `docs/pre-launch-checklist.md` القسم 12.

### خطة الدفعات المقترحة (لم تُنفَّذ أي ترقية)
1. **Express HTTP:** `express@4.22.3` (patch) + `proxy-addr@2.0.8` + `body-parser@1.20.9` (نطاقات express تقبلها؛ >14 يومًا) — يغلق critical + high.
2. **Axios:** `axios@1.21.0` (ليس 1.23.0 المنشور قبل يومين) + `follow-redirects@1.16.3` (override) — يغلق 4 high.
3. **ORM/DB:** `drizzle-orm@0.45.4` + `mysql2@3.25.0` — يغلق 2 high؛ مخاطر توافق متوسطة (minor 0.x/3.x) مع اختبارات كاملة.
4. **التحقق:** `zod@4.6.7` — يغلق high؛ أغلب مدخلاتنا العامة عليها `.max` لكن `mediaBuying` فيها `z.array(z.string())` بلا حد (إخراج AI).
5. **Markdown/Mermaid transitives:** `dompurify@3.5.0` (>14 يومًا؛ 3.5.2 أحدث من 14 يومًا)، `es-toolkit@1.53.1` (>14)، `hast-util-raw@9.2.2` + `hast-util-from-html@2.1.0` + `parse5@8.1.1` (>14) — بلا ترقية streamdown/mermaid major؛ يغلق 3 high في الإنتاج.
6. **أدوات dev (بلا major):** `vite@7.3.8`، `cross-spawn@7.1.2` (override)، `source-map-js@1.2.2`، `undici@8.12.2` (override) — إصدارات >14 يومًا.
7. **يتطلب موافقة major:** ترقية `vitest` (2.1.9 → 4.1.12، منشور 2026-10-15؛ يُزيل tinypool ويتخلص من vite 5.4.21 المتداخل؛ أو 5.1.2 الأحدث) — تغيير إطار الاختبار يحتاج موافقتك. بدونه تبقى: vitest critical + tinypool×2 + vite 5.4.21 critical + launch-editor high.
8. **أحدث من 14 يومًا / major (للموافقة إن أردتها):** `dompurify@3.5.2` (2026-12-20)، `axios@1.23.0` (2026-12-22)، `mysql2@3.27.0` (2026-12-15)، `es-toolkit@1.54.0` (2026-12-11)، `jsdom@31.3.0` (2026-12-13)، `streamdown@2.8.4` (major، 2026-12-22)، `mermaid@13.0.0` (major، 2026-12-16)، `vite@8.4.6` (major، 2026-12-24)، `cross-spawn@8.0.0` (major).

القواعد الملتزم بها في الخطة: بلا `pnpm audit --fix` أو `--force`، بلا major بلا موافقة، الإصدارات المختارة عمرها >14 يومًا، و`pnpm check` + `pnpm test` + `pnpm e2e` + `pnpm build` بعد كل دفعة، مع تحديث `pnpm audit --prod` والأدلة.

### نتيجة التنفيذ (2026-12-24)

**0) قفل سيرفر التطوير (commit `d3cee67`):** سيرفر التطوير يسمع على `127.0.0.1` افتراضياً (متغير `HOST` صريح لفتحه)، `vite.config.ts` و`server/_core/vite.ts` allowedHosts محصور بـ`localhost` و`.localtest.me`؛ تحقّق `Get-NetTCPConnection` = `127.0.0.1` فقط، و`pnpm e2e` يبقى أخضر (`*.localtest.me` محفوظة IPv4/IPv6 تلقائياً في Vite).

**1) الدفعة 1 (commit `896574a`):** `express@4.22.3` + `proxy-addr@2.0.8` + `body-parser@1.20.9` (overrides)؛ وإضافة `server/_core/bodyLimits.ts` + اختباراته (8): حد افتراضي 1MB لـJSON/urlencoded، و`products.create` = 140MB و`storefront.uploadAsset` = 9MB فقط بعد تحقق الجلسة محلياً (cookie `app_session_id`/`session`/Bearer عبر `verifySessionToken`)؛ معالج أخطاء 413 بعربي. قياس أحجام الرفع الفعلية (file_storage/DB): صور المنتج الأعلى 2.25MB (حد العميل 3.5MB/صورة، 12 صورة كحد)، الملف الرقمي الأعلى المخزن 11.84MB (السقف 50MB)، uploadAsset الأعلى 0.29MB (السقف 5MB). سيناريو E2E جديد `I-body-limits-max-uploads`: 413 لطلب عام كبير + 401 بلا مصادقة + uploadAsset 5MB + 12 صورة منتج + ملف رقمي 50MB — كله ناجح.

**2–6) الدفعات:** axios@1.21.0 + follow-redirects@1.16.3 (`be91c56`)؛ drizzle-orm@0.45.4 + mysql2@3.25.0 (`5cda073`، مع تشغيل كل السكربتات الحية: 11+12+9+6+6+41+17+7+12/12 + snapshots 46 strict-valid + legacy-migrate candidates=0 وstore-1 ثابت)؛ zod@4.6.7 + ربط `mediaBuying.ts` بحدود `.max` (`b7cade0`)؛ dompurify@3.5.0 + es-toolkit@1.53.1 + hast-util-raw@9.2.2 + hast-util-from-html@2.1.0 + parse5@8.1.1 (`7be4e3e`)؛ vite@7.3.8 + cross-spawn@7.1.2 + source-map-js@1.2.2 + undici@8.12.2 (`0e1d080`).

**vitest@4.1.12 (فرع `chore/vitest-4` → `bf68162`، مدموج):** `pnpm test` = نفس النتيجة **120 ملف ناجح · 4 متخطى؛ 815 اختبار ناجح · 5 متخطى** (بلا حذف ولا skip جديد)؛ e2e 10/10؛ build سليم.

**النتيجة النهائية للتدقيق:**
- `pnpm audit`: من **73** (7 critical · 24 high · 31 moderate · 11 low) إلى **6** (0 critical · 0 high · 5 moderate · 1 low).
- `pnpm audit --prod`: من **23** (1 critical · 11 high · 5 moderate · 6 low) إلى **2** (1 moderate · 1 low).
- **المتبقّي (موثّق كاستثناء في `docs/defect-log.md`):** `axios@1.21.0` moderate (الإصلاح ≥1.22.0 أحدث من 14 يوماً — سيُسأل المالك)، `katex` low (عبر streamdown، fix ≥0.18.2)، وmoderate أدوات dev فقط (`esbuild`، `postcss-selector-parser`، `semver`). لا major دون موافقة.
- `store-1` checksum ثابت `86ca3e…fcbf` (dry-run) و`f0d44fab77f2` (e2e) قبل/بعد كل دفعة؛ لا migration ولا تعديل schema.

## سجل 7.4 — الإشعارات للمعيَّن + Outbox إجراءات Call Center (مكتمل — وسم `phase-7.4`)

### الدفعة (أ) — الإشعارات للمعيَّن فقط (commit `fc83c4c`)
- `server/callCenterNotifications.ts`: `notifyCallCenterAgents(storeId, orderId, event, order)` يحدد المعيَّن من `store_order_items.confirmationAgentId` (مع ربط `store_orders.storeId`) ويرسل **فقط** له إن كان `enabled` وفعّل نوع الإشعار (`isAgentSubscribedToEvent`). الطلب غير المعيَّن = 0 بريد موظفين (إشعارات المالك تبقى كما هي)؛ المنتجات/`fullAccess` لم تعد تُستخدم لتوسيع المستقبلين. أُضيف `statusChangeEventFor` واختبارات `callCenterNotifications.test.ts` (6: معيَّن فقط، غير معيَّن، إشعار مغلق، تنسيق البريد، الخرائط).
- `server/routers/orders.ts`: تمرير `result.id`/`input.orderId` بدل قائمة المنتجات.
- `server/callCenterDb.ts` (`returnDisabledAgentOrdersToQueue`): عند إعادة تعيين طلب بعد تعطيل وكيل يُرسل إشعار `new_order` للمعيَّن الجديد فقط إن نجح الإسناد؛ إن رجع للطابور بلا معيَّن فلا إشعار.
- `server/routers/callCenter.ts`: إشعار تغيير الحالة يُرسل فقط عند `outcome="applied"` (وليس no-op/تعارض).

### الدفعة (ب) — Outbox + CAS + ageMs (commit `3769f9b`)
- **السيرفر بلا migration:** `updateCallCenterOrderStatusGuarded` في `server/db.ts`: داخل معاملة واحدة وقفل `SELECT ... FOR UPDATE` ثم **تحديث شرطي واحد (CAS)** على `fulfillmentStatus = expectedStatus AND updatedAt = expectedUpdatedAt`:
  - نجاح CAS → تطبيق المخزون (نفس الحراس) + نسخة العمولة داخل نفس المعاملة + إعادة قراءة الطلب (`outcome="applied"`).
  - فشل CAS والحالة الحالية = الهدف → `outcome="noop"` بلا أي أثر (لا مخزون، لا عمولة، لا إشعار) ويعيد 200.
  - غير ذلك → `CONFLICT` (HTTP 409) بلا تعديل.
  - لا يُخزَّن `actionId` ولا أي شيء في `productIdsJson` أو عمود آخر؛ `actionId` للتحقق/النقل فقط.
- **ageMs:** العميل يرسل `ageMs = Date.now() - createdAt`؛ السيرفر يرفض ما فوق 15 دقيقة (HTTP 400) قبل المساس بالقاعدة؛ لا مقارنة ساعة هاتف/سيرفر.
- **الواجهة (`client/src/pages/callCenterOutbox.ts` + `CallCenter.tsx`):** الـoutbox في `localStorage` بمفتاح `abdou_cc_outbox_v1:<agentId>` (معزول لكل موظف عبر `agent.id` من الداشبورد الموثق)؛ الحقول فقط: `actionId, orderId, expectedStatus, expectedUpdatedAt, targetStatus, createdAt, expiresAt, attempts, nextAttemptAt`؛ **بلا اسم/هاتف زبون وبلا توكن** (وتُجرَّد أي حقول زائدة عند القراءة). الحفظ فور التأكيد قبل الإرسال، التراجع 10 ثوانٍ يحذف محلياً بلا شبكة، الحذف فقط بعد رد سيرفر قاطع؛ إعادة المحاولة عند `online`/الظهور/إعادة التحميل/`pagehide` بـbackoff 2s→60s؛ صلاحية 15 دقيقة؛ 401 يبقي السجل ويطلب دخول؛ 5xx/شبكة يبقي ويعيد؛ 400/403/404/409 يحذف ويعرض النتيجة (تعارض/منتهي/خطأ) في شريط `cc-outbox-result`. التوكن الحالي `abdou_call_center_token` في `localStorage` سلوك قائم سابق خارج الـoutbox.
- **اختبارات:** `callCenterOutbox.test.ts` (14)، `CallCenter.ui.test.tsx` (13: حفظ/تأكيد/تراجع/صفحة/visibility/unmount/إعادة تحميل/إعادة محاولة/409/401/عدم تخزين بيانات أو توكن/عزل)، `server/routers/callCenter.test.ts` (+5: applied/noop/409/رفض ageMs/طلبان متزامنان = أثر واحد وبريد واحد)، وتحديث `scripts/call-center-flush-check.ts` (10/10 PASS: تأكيد/إلغاء/إعادة نفس الإجراء no-op/تعارض 409/ageMs 400/تنظيف 0).
- **E2E:** `J-callcenter-outbox-offline-return` (تأكيد بلا إنترنت → حفظ محلي بلا بيانات/توكن → إعادة تحميل → عودة الاتصال → confirmed/مخزون 9/عمولة 50.00/outbox فارغ + إجراءان متزامنان بنفس الإجراء = 200/200 ومخزون 8 ونصف واحد) و`K-callcenter-outbox-conflict-owner-edit` (المالك يلغي الطلب أثناء حجب الإرسال → 409 ورسالة تعارض، الحالة تبقى cancelled والمخزون 10 وبلا عمولة).
- **التحقق:** `pnpm check` 0 أخطاء؛ `pnpm test`: **121 ملف ناجح · 4 متخطى؛ 845 اختبار ناجح · 5 متخطى · 0 فاشل**؛ `pnpm e2e`: **12/12 PASS** (`e2e-artifacts/20261224123549-0685`)، cleanup=true، `store-1` checksum ثابت `f0d44fab77f2`.
- **فجوة معروفة (غير مغطاة بـCAS):** عمود `updatedAt` نوعه `timestamp(0)` (دقة ثانية واحدة)؛ تغييران داخل نفس الثانية قد يتشاركان نفس `updatedAt`، فلا يكشف CAS تغييراً غير-حالة أو تغيير حالة ثم رجوعها لنفس القيمة داخل نفس الثانية. كما أن `actionId` غير محفوظ، فلا يوجد سجل تدقيق/تمييز دقيق بين نفس الإجراء وإجراء آخر أدّى لنفس الحالة. إن احتجنا تغطية أو تدقيقاً كاملاً فالبديل جدول مستقل بقيد فريد `(storeId, actionId)` — **SQL مقترح فقط لم يُطبَّق**:
```sql
CREATE TABLE call_center_order_actions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  storeId INT NOT NULL,
  actionId VARCHAR(64) NOT NULL,
  agentId INT NOT NULL,
  orderId INT NOT NULL,
  expectedStatus VARCHAR(32) NOT NULL,
  targetStatus VARCHAR(32) NOT NULL,
  result VARCHAR(24) NOT NULL,
  currentStatus VARCHAR(32) NULL,
  createdAt TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expiresAt TIMESTAMP(3) NOT NULL,
  UNIQUE KEY cc_action_store_unique (storeId, actionId),
  KEY cc_action_order_idx (storeId, orderId),
  KEY cc_action_expiry_idx (expiresAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```
- لا migration ولا تعديل schema ولا لمس `store-1`.

## سجل 7.5 — الجداول المتبقية على الهاتف عبر `ResponsiveView` (مكتمل — وسم `phase-7.5`)

### 0) تحقق قياس `pnpm e2e:perf:prod` بعد ترقية vite (7.8)
- **لم يكن مُشغَّلًا بعد الترقية:** آخر تشغيل production كان `e2e-artifacts/20261224071942-4u34` (07:19Z) قبل commit `0e1d080` لترقية `vite@7.3.8` (10:59 محليًا).
- أُعيد تشغيله بعد ترقية 7.8 (وقبل تعديلات 7.5): `e2e-artifacts/20261224125121-rkjh` — المدة 301,607ms، 2 متجر probe حُذفا، 0 بقايا، `store-1` checksum `f0d44fab77f2` ثابت.
- **النتائج (production build + `node dist/index.js`، CDP Slow 4G + CPU×4، 390×844):**
  - المنتج `/p/:id`: LCP قبل 17,172ms ← بعد **6,760ms** (−60.6%)؛ صور 2,516,344B ← **274,554B** (−89.1%)؛ CLS 0.
  - الباقة `/b/:slug`: LCP قبل 17,196ms ← بعد **6,920ms** (−59.8%)؛ صور 2,516,344B ← **274,554B** (−89.1%)؛ CLS 0.
  - الفئة `/store/category/:slug`: LCP قبل 16,656ms ← بعد **4,996ms** (−70.0%)؛ صور 2,516,344B ← **42,034B** (−98.3%)؛ CLS 0.0003.
  - A/B `fetchPriority=high`: off وسيط 7,196ms مقابل high 7,140ms (فرق 0.78% دون عتبة 3%) → **يبقى معطّلًا** (`VITE_LCP_FETCH_PRIORITY_HIGH`).
  - ملاحظة: أرقام production أعلى قليلًا من تشغيل 7.7 (6,140/6,496/3,792ms) لتباين الشبكة/البيئة؛ التحسن عن `pre-7.3` ما زال 60–70% وبايتات الصور ثابتة تقريبًا.

### 0-ب) تجربة بريد Gmail حية — `docs/pre-launch-checklist.md`
- أُضيفت لإلزاميات ما قبل الإطلاق (القسم 9): إرسال رسالة حقيقية إلى صندوق Gmail فعلي والتحقق من الوصول للوارد لا المزعج، `SPF/DKIM/DMARC=pass`، صحة `From`/`Reply-To`، العربية/RTL، وعمل روابط التنزيل/الدفع من داخل Gmail — **لم تُنفَّذ بعد** (تحتاج بيانات إرسال/نطاق إنتاج).

### جرد جداول اللوحة ومصفوفات التكافؤ
القاعدة المشتركة لكل الصفحات أعلاه: `<768px` بطاقات `EntityCard` فقط، `768–1279px` جدول مخفف فقط، `≥1280px` جدول كامل فقط (عرض واحد في DOM عبر `ResponsiveView`/`matchMedia`)؛ أهداف اللمس 44px على البطاقات (وبنود النماذج/المحددات على الهاتف)؛ لا migration ولا تغيير منطق/APIs ولا لمس `store-1`.

| # | الصفحة/الجدول | الحالة | الأعمدة والإجراءات (مصفوفة التكافؤ) |
|---|---|---|---|
| 1 | الطلبات `Orders.tsx` | مكتمل Phase 6 | 10 أعمدة: تحديد/طلب+تاريخ/عميل+هاتف+عنوان/منتج/إجمالي/حالة/تحديث حالة/شحن/إجراءات؛ البطاقات 390 تضم: checkbox، هاتف `tel:`، select الحالة، بوليصة/PDF، تحديد متعدد + رفع جماعي، تعديل، منتجات؛ الجدول المخفف يدمج العنوان داخل العميل والحالة/المحدد. |
| 2 | Call Center (طلبات الوكيل) `CallCenter.tsx` | مكتمل Phase 6 | طلب/زبون/هاتف/إجمالي/حالة/تغيير حالة؛ البطاقات: هاتف `tel:` + أزرار سريعة (تأكيد/إلغاء/لم يرد) + select كامل مع outbox/تراجع. |
| 3 | المنتجات `Products.tsx` (`39bc3e0`) | مكتمل | **الأعمدة:** تحديد الكل/اختيار، المنتج (صورة+عنوان+شارة منشور/مسودة)، تم الإنشاء، الطلبات (0)، السعر، الإجراءات. **الإجراءات:** فتح صفحة الهبوط (تبويب جديد)، تعديل (عنوان/زر/تطبيق)، تكرار، حذف (AlertDialog تأكيد). **التخطيطات:** كامل 6 أعمدة؛ مخفف 4 أعمدة (تم الإنشاء + الطلبات داخل خلية المنتج)؛ بطاقة 390: checkbox 44px، صورة/عنوان/شارة، التاريخ/الطلبات/السعر، والأزرار الأربعة 44×44. |
| 4 | ProShip المالك `ForShip.tsx` (`9657720`) | مكتمل | **الأعمدة:** الطلب (رقم+عميل)، المنتجات (عناوين+عدد قطع)، شركة الشحن (Ecotrack/مرتبطة + رقم تتبع)، الحالة (شارة حالة الشركة + select حالة المتجر + نص حالة الشركة)، آخر تحديث، إجراء. **الإجراءات:** مزامنة مفردة (تعطيل/دوران للطلب الجاري فقط)، حذف من الأرشيف (تأكيد `window.confirm`)، رفع صورة/فيديو + تعليق + إرسال واتساب، مزامنة الكل/حذف الكل (شريط الصفحة، تأكيد للحذف). **التخطيطات:** كامل 6 أعمدة؛ مخفف 6 أعمدة بأحجام/حشوات أصغر؛ بطاقة 390 تضم كل الحقول والإجراءات بنفس المعالجات (بلا لمس منطق المزامنة). |
| 5 | ProShip الوكيل `AgentForShip.tsx` (`ff1ebc4`) | مكتمل | **الأعمدة:** الطلب (+تاريخ في المخفف)، المنتجات+قطع، شركة الشحن+تتبع، الحالة (شارة الشركة+حالة المتجر)، آخر تحديث (كامل؛ يُدمج في خلية الطلب للمخفف)، إجراء. **الإجراءات:** مزامنة للفعّال، أو حذف للأرشيف عند `fullAccess` (تأكيد)، رفع وسائط+تعليق+إرسال عند `fullAccess`، مع مزامنة الكل/حذف الكل في الشريط. بطاقات 390 بأزرار 44px، وجدول مخفف 5 أعمدة. |
| 6 | DigitalProducts (الطلبات الرقمية) (`07dc91f`) | مكتمل | **الأعمدة:** الطلب+التاريخ، العميل+البريد، الإجمالي، الدفع (مدفوع/قيد الانتظار)، الإجراء. **الإجراءات:** تأكيد الدفع وإنشاء الرابط؛ استعادة رابط التنزيل؛ روابط التنزيل (روابط خارجية) + «رابط جديد». لا إجراءات مدمرة. كامل 5 أعمدة؛ مخفف 5 أعمدة؛ بطاقات 390 بأزرار/روابط ≥44px. |
| 7 | Profitability — حسب المنتج (`87cc007`) | مكتمل | المنتج/الكمية/الإيراد/Ad Spend/التكلفة/الربح (+تلوين موجب/سالب)؛ للقراءة فقط. مخفف يدمج الكمية تحت المنتج؛ بطاقات 390 بكل الحقول. |
| 8 | Profitability — حسب الحملة (`87cc007`) | مكتمل | الحملة/المصدر (اسم+ID+مصدر)، الطلبات، الإنفاق، النتائج، الربح، ROAS؛ للقراءة فقط. مخفف يدمج النتائج تحت الحملة؛ بطاقات بكل الحقول. |
| 9 | Profitability — تفصيل الطلبات (`87cc007`) | مكتمل | رقم الطلب، الحالة، الحملة، الإيراد، التكلفة، الربح الحقيقي (حد 50 صفًا محفوظ)؛ للقراءة فقط. مخفف يدمج الحالة+الحملة تحت رقم الطلب؛ بطاقات بكل الحقول. |
| 10 | AiAnalytics — Wilaya Conversion Intelligence (`c4335e5`) | مكتمل | الولاية (+الرمز)، 7 مقاييس (تحويل/تأكيد/توصيل/رفض/AOV/CAC/ربح لكل طلب) بألوان العتبات كما هي، إجمالي الطلبات. للقراءة فقط. كامل 9 أعمدة؛ مخفف 4 أعمدة (الولاية/المعدلات/القيم/الإجمالي)؛ بطاقات 390 بكل المقاييس. أزرار التحليل/التحديث خارج الجدول لم تتغير. |
| 11 | ProductCreate — جدول المتغيرات (`fab9a88`) | مكتمل | المتغير (+شارة مخزون منخفض)، الصورة (select mediaId)، SKU، السعر، قبل التخفيض، المخزون، حد التنبيه، متاح (switch). الإجراءات = تعديل كل الحقول + التبديل (نفس `updateVariant`). كامل 8 أعمدة؛ مخفف 5 أعمدة (التسعير يجمع SKU/السعر/قبل التخفيض، المخزون يجمع المخزون/حد التنبيه)؛ بطاقات 390 بكل الحقول وحقول 44px وswitch بمنطقة لمس 44px. |
| 12 | OrderEdit — بنود الطلب (`cc13f0f`) | مكتمل | المنتج، الكمية، السعر؛ للقراءة فقط. كامل/مخفف 3 أعمدة (حشوات أصغر للمخفف)؛ بطاقات 390. حفظ التعديل خارج الجدول لم يتغير. |
| — | ComponentShowcase | مستثنى | جدول عرض مكوّنات توضيحي وليس جدول بيانات لوحة. |
| — | صفحات غير جدولية (Categories/Offers/Funnels/Customers/Connecteurs/Settings/Home/Templates/Delivery…) | مستثنى | لا تحتوي `<table>`؛ تستعمل قوائم/بطاقات أصلًا. |

### التحقق
- `pnpm check`: 0 أخطاء.
- اختبارات جديدة/محدّثة: `Products.ui.test.tsx` (3)، `ForShip.ui.test.tsx` (4)، `AgentForShip.ui.test.tsx` (3)، `DigitalProducts.ui.test.tsx` (3)، `Profitability.ui.test.tsx` (6)، `AiAnalytics.ui.test.tsx` (3)، `ProductCreate.ui.test.tsx` (8)، `OrderEdit.ui.test.tsx` (3) — كل تخطيط (390/768/1440) يتحقق من وجود عرض واحد فقط في DOM وينفّذ الإجراءات المتاحة فيه.
- سيناريو E2E جديد `L-dashboard-tables-390-products-proship` (`60b2e78`): على 390px — المنتجات بطاقات فقط (0 جدول)، لا فيض أفقي، أزرار الإجراءات ≥44px، تعديل/رجوع، تكرار، إلغاء حذف مع تأكيد؛ ProShip بطاقات فقط، لا فيض، select/زر 44px، تغيير حالة يدوي يُحفظ في DB، تأكيد حذف الأرشيف يُلغى، **0 طلبات خارجية** (لا اتصال حقيقي بشركة التوصيل). النتيجة: PASS.
- لقطات قبل/بعد PNG (fullPage) **خارج git** في `C:\dev\abdou-store-backups\phase-7.5-screenshots\{before,after}\` لـProducts وProShip على 390/768/1024/1440 مع `manifest.json`؛ التُقطت قبل من worktree عند `9e8b94a` وبعد من HEAD؛ متجر `probe75-*` حُذف و`leftovers={}`. `store-1` لم يُلمس.
- `pnpm test` (الكامل بعد إضافة مهلة 15s لاختبارين ثقيلين متوازيين — `2b1cdc4`): **125 ملف ناجح · 4 متخطى (129)؛ 865 اختبار ناجح · 5 متخطى (870)، 0 فاشل**.
- `pnpm e2e` الكامل: **13/13 سيناريو PASS** (بما فيها L الجديد)، `e2e-artifacts/20261224132100-www2`، التنظيف `stores=16 leftovers=0 store1Unchanged=true`، checksum `store-1` `f0d44fab77f2` ثابت؛ قياس dev المصاحب: product LCP 27,068→15,944ms، bundle 25,304→15,056ms، category 24,224→12,180ms، `fetchPriority` A/B off 15,960ms مقابل high 15,940ms (0.13% → يبقى معطّلًا).
- `pnpm check` بعد كل التعديلات: 0 أخطاء.
- لا migration، لا تغيير API/منطق أعمال، لا لمس `store-1`.
