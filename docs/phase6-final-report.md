# تقرير Phase 6 النهائي — ضمان الجودة قبل الإطلاق

**تاريخ التقرير:** 2026-12-13 (آخر تحديث: 2026-12-17)  
**التحقق عند الكوميت:** `1a8de3d74e30f3a5e143b86deb962681dfca33a3`  
**تحديثات لاحقة:** flush keepalive + اختبار تكامل حي ضد `appRouter` + حارس بيئة الإنتاج + توثيق outbox بلا تنفيذ.  
**الفرع:** `main` · **الوسم:** `phase-6-complete` (على كوميت التوثيق النهائي)

---

## 1) ملخص تنفيذي (10 أسطر)

1. أُغلقت بنود Phase 6 الستة: عزل المستأجرين، الإصدارات/التراجع/الاحتفاظ، التزامن وسباقات الطلبات، SEO، الأداء الفعلي، وRTL/Responsive.
2. أُصلحت الثغرات الثلاث عالية الخطورة S1 وS2 وS3، إضافة إلى ثغرات/نقاط صلبة أخرى في الملفات الرقمية المدفوعة، والسلة المتروكة، ودخول التطوير، والحمولة العامة.
3. لم تُطبَّق أي هجرة مخطط جديدة في Phase 6 عدا `0069 call_center_settings` (طُبّقت قبل الموافقة، وموثّقة بخطة تراجع)؛ بقية العمل استخدم المخطط/JSON الموجود.
4. الإصدارات المنشورة غير قابلة للتعديل، والتراجع يُنشئ إصدارًا جديدًا، والمسودة/النشر محميان بـCAS، والنشر يتطلب `expectedDraftVersion`.
5. سباقات الطلبات محمية: الخصم عند التأكيد مرة واحدة، أرقام طلبات فريدة، تعيين Round-robin داخل قفل، منع الإرسال المزدوج، وآثار حالة idempotent.
6. SEO صار يخدم metadata/OG/JSON-LD/robots/sitemap لكل متجر في أول HTML، بأصل موثوق، مع `noindex` للمسارات الخاصة و404/503 للكيانات/المضيفات غير المحلولة.
7. الأداء تحسّن بوضوح: LCP الرئيسية 20.55s → 2.86s داخل بند الأداء، ثم Perf 89 وCLS 0.000 بعد استضافة الخطوط ذاتيًا؛ المنتج 25.72s → 6.19s ثم LCP 6.17s.
8. RTL/Responsive: الطلبات وCall Center يعملان بعرض واحد في DOM (بطاقات/جدول مخفف/جدول كامل)، مع إصلاح 6 مشاكل RTL/تباين/لمس.
9. الاختبارات النهائية: **674 ناجح · 5 متخطّى · 0 فاشل**؛ `pnpm check` 0 أخطاء؛ `pnpm build` ناجح؛ السكربتات الحية **105/105 PASS** + تدقيق 41 نسخة صالحة.
10. التطبيق **ليس جاهزًا للإنتاج بعد**: قاعدة/سيرفر إنتاج مستقلان، تخزين/CDN مستقلان عن Manus، ضبط `NODE_ENV=production` وحذف `dev_owner_001`، خط أنابيب الصور، ثيم الصفحات الداخلية، وجداول المنتجات/ProShip المتبقية.

---

## 2) جدول بنود Phase 6 (1–6)

| البند | ما نُفّذ | الـcommits | الملفات الرئيسية | تغييرات DB/API (الهجرات) | الاختبارات (آلية/حية/فحص بصري آلي) | المناطق غير المفحوصة |
|---|---|---|---|---|---|---|
| **1) عزل المستأجرين + الأمان** | تدقيق كل استعلامات المتجر، fail-closed للنقاط العامة، إصلاح S1/S2/S3، تأمين الملفات الرقمية، تقوية `saveAbandoned`، تقييد دخول التطوير، توحيد الهاتف، وإزالة مراجع الملفات الرقمية من الحمولة العامة | `ac8339e`·`cccc4e8`·`7619cda`·`f516d9b`·`a7a70a8`·`c611896`·`7860ee6`·`e458f53`·`6e744ac`·`7735650`·`d9d05b7`·`1f69ee1`·`44b0ec0`·`705fb74` | `server/forshipCore.ts` · `server/forship.ts` · `server/_core/storageProxy.ts` · `server/_core/storagePaths.ts` · `server/orderPricing.ts` · `server/db.ts` · `server/callCenterDb.ts` · `server/secureSecrets.ts` · `server/_core/mediaSignature.ts` · `server/_core/digitalMedia.ts` · `server/_core/rateLimit.ts` · `server/_core/devLogin.ts` · `server/phone.ts` · `server/productPayload.ts` · `server/routers/{products,orders,digital,saveAbandoned}.ts` | **هجرة واحدة:** `0069` جدول `call_center_settings` (طُبّقت قبل الموافقة؛ خطة تراجع موثقة). لا تغيير مخطط آخر. **API:** تجاهل `priceOverride` من الكليان، `resolveDownload` يعيد `signedUrl` بدل `storageKey`، حذف مراجع الملفات الرقمية من ردود المنتجات، عقد `saveAbandoned` يعيد `{saved,reason}`، و`dev-login` مسجّل فقط في `NODE_ENV=development` | **آلية:** `tenantIsolation` 10 · `storageProxy` 28 · `orderPricing` 19 · `orders` 12 · `digitalDownloads` 12 · `saveAbandoned` 16 · `phone` 6 · `forshipCore` 13 · `ecotrackSync` 8 · `devLogin` 3. **حية:** checkout-pricing 6/6 · digital-file 6/6 · public-payload 11/11. **فحص بصري آلي:** لا شيء على واجهات الإنتاج | APIs شركات التوصيل الحقيقية؛ Forge/التخزين الإنتاجي؛ DNS/WAF متعدد المستأجرين؛ حدود المعدل على الحافة؛ دورة زبون إنتاجية كاملة |
| **2) الإصدارات/التراجع/الاحتفاظ** | إصدارات append-only، فصل Draft/Published، رجوع Modern آمن عند فساد اللقطة، تطبيع مرئي للقطات القديمة، سياسة احتفاظ 200/50 (تخطيط بلا حذف)، CAS للمسودة، نشر بـ`expectedDraftVersion`، تراجع = إصدار جديد، سجل تدقيق | `0c238e9`·`79ba342`·`9c45c18`·`65dcaa6`·`82533f5` | `server/storefrontDb.ts` · `server/storefrontRetention.ts` · `server/storefrontSnapshotHealth.ts` · `server/storefrontNormalizationLog.ts` · `server/routers/storefront.ts` · `shared/storefront/{storefrontConfig,themeSchema,normalization}.ts` · `client/src/storefront/editor/{useStoreDraft,PublishedHealthBanner}*` | **لا migration.** **API:** `storefront.publish` يتطلب `expectedDraftVersion`؛ `saveDraft` يقبل `force` ويعيد تعارضًا صريحًا؛ `publicConfig` يعيد `fallback/fallbackReason/latestVersionNumber`؛ `managed.publishedHealth` يعيد `normalizationDrops`؛ إجراء تدقيق `draft_force_save` | **آلية:** `storefront` 32 · `storefrontRetention` 8 · `storefrontSnapshotHealth` 11 · `storefrontNormalizationLog` 3 · `storefrontDb` 10 · `useStoreDraft` 6 · `publishContract` 2. **حية:** storefront-versions 12/12 · snapshots-audit: متجر واحد/41 نسخة strict-valid/0 drops. **فحص بصري آلي:** لا شيء | تنفيذ حذف الاحتفاظ فعليًا؛ سلوك تعدد النسخ/الكاش؛ لقطات الإنتاج؛ كسر مراجع `fromVersion/toVersion` عند حذف فعلي (لم يُنفّذ) |
| **3) التزامن + سباقات الطلبات** | 3أ: CAS للمسودة، autosave 1s بلا نشر، retry لأرقام الإصدارات، تسلسل نشر/تراجع، تعارض صريح بلا last-write-wins. 3ب: خصم المخزون عند التأكيد مرة واحدة، أرقام طلبات فريدة، Round-robin داخل `FOR UPDATE`، منع الإرسال المزدوج بقفل هاتف، استرجاع idempotent، ويب هوك بلا رفض بسبب نقص المخزون | `65dcaa6`·`82533f5`·`16034e8`·`72bb1fa`·`1e7da97` | `server/db.ts` · `server/callCenterDb.ts` · `server/orderConcurrency.ts` · `server/routers/orders.ts` · `server/storefrontDb.ts` · `client/src/storefront/editor/useStoreDraft.ts` · `client/src/storefront/{builder/BuilderPage,builder/ThemeEditorPage}.tsx` · اختبارات `orderConcurrency`/`orderRaceGuards`/`orders`/`storefrontDb` | **لا migration.** **API/سلوك:** المخزون يُخصم عند أول انتقال للتأكيد بدل الإنشاء؛ الإرسال المزدوج يعيد نفس الطلب (`deduplicated:true`)؛ النشر/التراجع يتسلسلان؛ تغيير حالة آلية لا يُرفض بسبب نقص المخزون | **آلية:** `orderConcurrency` 8 · `orderRaceGuards` 11 · `orders` 12 · `storefrontDb` 10 · `useStoreDraft` 6 · `publishContract` 2. **حية:** storefront-concurrency 13/13 · orders-concurrency 41/41 (بما فيها المخزون/العروض/الويب هوك/قفل الهاتف/التنظيف). **فحص بصري آلي:** لا شيء | `createManualOrder`/`upsertAbandonedOrder` تحت تزامن عالٍ؛ سلوك TiDB الإنتاجي؛ مهلة `GET_LOCK` تحت ضغط شديد؛ شركات توصيل حقيقية |
| **4) SEO** | metadata/description/canonical/OG/Twitter/JSON-LD في أول HTML، WebSite/Product/BreadcrumbList/CollectionPage/ItemList، robots/sitemap لكل متجر، noindex للخاص/السلة/الدفع/المحرر/المعاينة، 404 للكيانات المفقودة، 503 للمضيف غير المحلول، شرط `isActive`، أصل موثوق `https://<slug>.<APP_BASE_DOMAIN>`, إصلاح روابط البريد/WhatsApp | `b0bd3b7`·`89dd699`·`667c215`·`6b45cf6`·`c4df266`·`2273a5f`·`d8b3175`·`08a186d`·`cccf47b`·`a154b0b` | `server/seo.ts` · `server/seoRoutes.ts` · `server/publicOrigin.ts` · `server/_core/vite.ts` · `server/_core/index.ts` · `server/db.ts` · `server/routers/digital.ts` | **لا migration.** **API/HTTP:** `/robots.txt` و`/sitemap.xml` لكل مضيف مع `Vary: Host` + `X-Store-Id`؛ ترويسات `X-Robots-Tag` وmeta noindex؛ `publicConfig` بلا تغيير جوهري؛ روابط التنزيل/البريد لا تقبل `baseUrl` من الكليان | **آلية:** `seo` 19 · `seoRoutes` 16 · `offers` 19 · `categories` 15 · `publicOrigin` 5. **حية:** seo-check 9/9. **فحص HTTP محلي:** دليل HTTP محلي موثّق (سلة/لوحة noindex، `/p/999` 404، مضيف غير محلول 503، Host مزور لا يغيّر canonical) | فهرسة Google الحقيقية؛ DNS/TLS الإنتاجي؛ نطاق مخصص؛ `hreflang`؛ sitemap على بيانات إنتاج؛ قاعدة/سيرفر إنتاج |
| **5) الأداء الفعلي** | gzip/br، تقسيم مسارات/قوالب، vendor chunks، تخطي حل المتجر للملفات الثابتة، إزالة N+1، كاش publicConfig 15s + إبطال عند النشر، assets immutable/HTML no-store، تحميل markdown/mermaid عند الحاجة، إزالة debug/umami، استضافة الخطوط ذاتيًا | `e42f3b4`·`dab2fb8`·`4a52b77`·`4845db7`·`b704657`·`9909aca`·`31f6240`·`e6d8453`·`a5765c6`·`550f3f5`·`b716112`·`705fb74`·`65104c1`·`3add71f`·`3df92bc`·`fc9285e`·`31dd1b7` | `server/_core/index.ts` · `client/vite.config.ts` · `server/db.ts` · `server/routers/storefront.ts` · `client/index.html` · `client/src/index.css` · `client/src/assets/fonts/*` · `client/src/components/FloatingChatbot.tsx` · `client/src/lib/chunkLoadRecovery.ts` | **لا migration.** **API/سلوك:** كاش `publicConfig` داخلي 15s مع إبطال عند النشر؛ ترويسات كاش HTML/assets؛ لا تغيير عقد API عدا حذف مراجع الملفات الرقمية من الحمولة العامة (`705fb74`) | **آلية:** `storefrontPublicConfigCache` 2 · `chatbot` 3 · `chunkLoadRecovery` 3. **حية:** SEO 9/9 · versions 12/12 · concurrency 13/13 · public-payload 11/11. **قياس:** Lighthouse قبل/بعد (أدناه) + لقطات بايت-ببايت. **فحص بصري آلي:** فحص headless بعرض 412×915 | TTFB/CDN الإنتاجي؛ INP الميداني (CrUX/RUM)؛ Forge 307؛ صور التاجر الثقيلة؛ أجهزة هاتف حقيقية؛ إعادة قياس الباقة/الفئة بعد الخطوط النهائية |
| **6) RTL / Responsive** | إصلاح 6 مشاكل RTL/تباين/لمس، `.dash-identity` P2، بطاقات الطلبات وCall Center بـ`ResponsiveView` (عرض واحد في DOM)، أزرار `tel:`، Bold `#8A6100`، Boutique، درج اللوحة، الشات، Connecteurs، وتأكيد+تراجع لأزرار Call Center السريعة | `8c1a888`·`6876142`·`b136b00`·`b13b98c`·`cfc11a8`·`7d22540`·`3743052`·`60f9b68`·`b1bbcfd`·`c2f238c`·`d11a9c1`·`5ab4b74`·`12eae81`·`388e68b`·`4ac7e76`·`a6a257b` | `client/src/components/DashboardLayout.tsx` · `FloatingChatbot.tsx` · `dashboard/{EntityCard,ResponsiveView}.tsx` · `pages/{Orders,CallCenter,Checkout,StoreCategory,Storefront}.tsx` · `storefront/templates/{Modern,Minimal,Bold,Boutique}*` · `styles/dashboard-chrome.css` · `docs/audit/phase6-rtl/*` | **لا migration.** **API:** لا تغيير؛ `callCenter.updateOrderStatus` بقي كما هو. **UI:** Quick actions الآن: تأكيد داخل نافذة، ثم مهلة تراجع 10s قبل الإرسال؛ وعند pagehide/visibility hidden/unmount يُرسَل المعلق فورًا بـ`fetch keepalive` | **آلية:** `Orders.ui` 4 · `CallCenter.ui` 9 (تأكيد/تراجع/flush/pagehide/hidden/unmount/عزل طلبات) · `SectionSettingsDialog.ui` 4 · `PublishedHealthBanner.ui` 4. **فحص بصري آلي:** 34 مسارًا × 4 عروض = 136 لقطة/قياس + فحص تفاعلي (درج/نافذة/COD/Tab). **حية:** call-center-flush 7/7 (HTTP فعلي + DB) | المنتجات/ProShip/بقية الجداول؛ ثيم الصفحات الداخلية (منتج/باقة/فئة/سلة/دفع/شكر)؛ تباين الصفحات القديمة؛ أهداف اللمس في القوالب/المحرر؛ Safari/Firefox وأجهزة حقيقية |

---

## 3) الأمان

### 3.1 الثغرات الثلاث المبلَّغ عنها

| ID | الخطورة | السبب | الإصلاح | الـcommit | التحقق |
|---|---|---|---|---|---|
| **S1** | **عالية** | `verifyWebhookSignature()` كان يعيد `true` عند غياب السر، فأي `POST /api/webhooks/carrier/:carrierId` بلا توقيع كان يُقبل ويغيّر حالات الطلبات | رفض بلا سر (fail-closed)، مقارنة زمن-ثابت `timingSafeEqual` مع فحص الطول، ورد **401 invalid signature**؛ المزامنة الدورية تبقى تعمل للحامل بلا ويب هوك | `ac8339e` | `forshipCore` 13 + `ecotrackSync` 8. **لم يُختبر حيًا مع شركة توصيل خارجية** |
| **S2** | **عالية** | `priceOverride` القادم من الكليان كان يتقدّم على سعر DB/العرض/الخيار، فيفرض سعرًا نهائيًا (مثل `1.00`) ويتجاوز شرط اختيار الخيار | إعادة حساب سعر الوحدة من DB (`orderPricing.ts`)، تجاهل `priceOverride` كسعر، حل عرض الكمية من `offers` مع `storeId` و`maxUses`/CAS، وفرض شروط Upsell (نفس المتجر، أساس موجود، كمية 1) | `f516d9b` + `a7a70a8` | `orderPricing` 19 + `orders` 12 + فحص حي 6/6 (offerId متجر آخر، maxUses، priceOverride مزيّف، Upsell، rollback) |
| **S3** | **عالية** | `GET /manus-storage/*` بلا مصادقة مع `key` يقبل `../` → قراءة ملفات محلية (أُثبت عمليًا `package.json` و`server/secureSecrets.ts`) | `sanitizeStorageKey` (فك ترميز مزدوج، رفض null/backslash/absolute/..)، `resolveWithinStorageRoot` بـ`path.resolve` + فحص البادئة، 400 للمفتاح غير الصالح، وتحصين الكتابة | `7619cda` | `storageProxy` 28 (path traversal/ترميز مزدوج/null/absolute + خدمة ملفات حقيقية) |

### 3.2 ثغرات/نقاط صلبة إضافية وجدت وأُصلحت

| الثغرة | الخطورة | السبب | الإصلاح | الـcommit |
|---|---|---|---|---|
| ملفات رقمية مدفوعة عبر البروكسي العام | **عالية** | `/manus-storage/digital-products/...` كان يُقدَّم بلا مصادقة | حجب بادئة `digital-products/` بـ404، رابط محلي موقّع HMAC+`exp` لمدة 5 دقائق عبر `/api/media`، والتنزيل عبر `/api/downloads/:token` فقط | `c611896` + `6e744ac` |
| مراجع الملفات الرقمية في ردود API | **متوسطة** | `digitalFileStorageKey/Url` كانت تُرجَع خامَّة للتاجر وبعض المسارات | `withoutDigitalFileRefs` على كل مخرجات المنتجات/التنزيل + تأكيد الحمولة العامة | `e458f53` + `705fb74` |
| `saveAbandoned` نقطة عامة قابلة للإغراق | **متوسطة** | بلا حد معدل/Turnstile/تحقق متجر ومنتج | حد (هاتف+متجر) 10/10د + أرضية IP 3000/10د، تطبيع الهاتف `^0[567][0-9]{8}$`, متجر/منتج نشط فقط، Zod limits، Turnstile اختياري، وعدم الثقة الخام بـ`X-Forwarded-For` | `7860ee6` + `7735650` + `d9d05b7` |
| `dev-login` بلا كلمة سر | **متوسطة/عالية** | كان متاحًا حسب الإعداد لا حسب بيئة صريحة | يُسجَّل فقط عند `NODE_ENV === "development"`؛ production/test/unset لا يسجّل المسار | `44b0ec0` |
| مفتاح تشفير الأسرار والـfallback | **متوسطة → مُغلق عند الإقلاع** | مشتق من `JWT_SECRET` مع fallback ثابت `"abdou-store-local-secret"`، ومفتاح توقيع `/api/media` بـfallback ثابت | أُزيل الـfallback الثابت من `secureSecrets.ts` و`mediaSignature.ts`؛ حارس إنتاج يرفض البدء إذا `JWT_SECRET` غائب/أقصر من 32/يساوي القيمة الثابتة، أو `DATABASE_URL`/`APP_BASE_DOMAIN` غير صالحين. لم يُبدَّل المفتاح الحالي (لا إعادة تشفير). | `1a8de3d` | `productionEnvGuard` 7/7 + فحص مصدر |
| `trust proxy` غير مضبوط | **متوسطة** | `req.ip` قد يكون عنوان البروكسي | الحد الأساسي على (هاتف+متجر) والأرضية IP مرتفعة؛ يلزم ضبط عدد hops في الإنتاج | — (متبقٍ) |

### 3.3 المخاطر الأمنية المتبقية

- **مفتاح واحد للجلسة والتشفير:** تدوير `JWT_SECRET` يكسر قراءة مفاتيح شركات التوصيل/Connecteurs المشفّرة (AES-256-GCM)، ومفتاح `/api/media` المحلي مشتق منه. الحل المقترح: `SECRETS_ENCRYPTION_KEY` مستقل + `keyVersion` + سكربت إعادة تشفير بلا فقد. (الحارس الجديد يمنع بدء الإنتاج بمفتاح ضعيف/غائب، لكنه لا ينفّذ فصل المفاتيح.)
- **الويب هوك بلا ربط صريح بالمتجر:** التحقق بالتوقيع ثم حل الشحنة بـ`carrierId+tracking` (رقم التتبع فريد عالميًا). الأمان يعتمد على سر كل حامل؛ بلا سر يبقى الويب هوك مغلقًا والمزامنة الدورية تغطي.
- **الملفات الرقمية:** الروابط المحلية تعيش 5 دقائق وتُمنح بعد استهلاك توكن التنزيل؛ Forge presign لم تُتحقق مدته/سلوكه الإنتاجي.
- **السلة المتروكة:** النقطة عامة بطبيعتها (بلا تسجيل)؛ محمية بحد معدل+تحقق، لكن أرضية الـIP فقط 3000/10د ولا توجد WAF متحققة في الإنتاج.
- **لا Admin override** ولا فصل أدوار كامل؛ تفويض المالك/الأدمن الحالي موجود على السيرفر لكنه يحتاج مراجعة إنتاجية.
- **إشعارات Call Center** قد تُرسل لكل الموظفين بدل المعيَّن (بند ما قبل إطلاق).
- **هجرة 0069** طُبّقت قبل الموافقة (موافقة رجعية بخطة تراجع)؛ هذا خطر إجرائي لا أمني مباشر.
- **انحراف مخطط** `stores.slug` (`varchar(180)` في DB مقابل `80` في schema) وفهرس `stores_owner_slug_unique` غير موجود في snapshot؛ لم يُوحَّد.

### 3.4 حارس بيئة الإنتاج (commit `1a8de3d`)

- **`JWT_SECRET`:** يجب أن يكون موجودًا، بطول ≥ 32 حرفًا، وألا يساوي القيمة الثابتة `"abdou-store-local-secret"`.
- **`DATABASE_URL`:** مطلوب وصالح كـURL بـ`mysql://` (أو `mysql2://`).
- **`APP_BASE_DOMAIN`:** مطلوب ونطاق صالح (يحتوي نقطة، بلا مسافات/رموز غير صالحة).
- **عند `NODE_ENV=production`:** `assertProductionEnv()` يُستدعى قبل `startEcotrackAutoSync()` و`startServer()`؛ أي فشل يرفع استثناءً ويوقف البدء.
- **بدون fallback ثابت:** أُزيل `"abdou-store-local-secret"` و`"abdou-store-media-local-secret"`؛ المفتاح الحالي لم يُبدَّل ولا حاجة لإعادة تشفير.
- **في التطوير:** لا يمنع الحارس البدء حتى مع غياب/ضعف السر (الاختبارات: production بلا سر يرفض · سر ضعيف يرفض · سر fallback يرفض · `DATABASE_URL`/`APP_BASE_DOMAIN` غير الصالحين يرفضان · development يبقى يخدم · بيئة إنتاج مكتملة تُقبل).

---

## 4) الأداء وSEO قبل/بعد

### 4.1 Lighthouse (هاتف، Slow 4G + 4x CPU، Lighthouse مخبري)

**Baseline على `main` قبل بند الأداء:**

| الصفحة | Perf | LCP | FCP | CLS | TBT | JS منقول | الصور | الطلبات |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| الرئيسية | 45 | 20.55s | 20.13s | 0.190 | 134ms | 3,510 KB | 3,059 KB | 16 |
| منتج | 44 | 25.72s | 20.05s | 0.002 | 440ms | 3,510 KB | 458 KB | 17 |
| باقة | 51 | 36.67s | 20.00s | 0.001 | 236ms | 3,510 KB | 2,763 KB | 17 |
| فئة | 54 | 36.37s | 20.21s | 0.000 | 138ms | 3,510 KB | 2,763 KB | 13 |

**بعد بند الأداء (وسيط 3 تشغيلات):**

| الصفحة | Perf | LCP | FCP | CLS | TBT | JS منقول | الصور | الطلبات |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| الرئيسية | **83** | **2.86s** | 2.44s | 0.190 | 15ms | 206 KB | 3,059 KB | 19 |
| منتج | **72** | **6.19s** | 2.77s | 0.002 | 52ms | 231 KB | 458 KB | 30 |
| باقة | **70** | **17.77s** | 2.61s | 0.001 | 24ms | 208 KB | 2,763 KB | 23 |
| فئة | **71** | **17.17s** | 2.53s | 0.000 | 35ms | 195 KB | 2,763 KB | 16 |

**بعد استضافة Rubik/Cairo ذاتيًا (3 تشغيلات، قبل إضافة Tajawal/Great Vibes):**
- الرئيسية: Perf **81 → 89** · LCP 2.93s → 3.13s · FCP 2.42s → 2.42s · CLS **0.116 → 0.000**.
- منتج: Perf **64 → 70** · LCP 6.43s → 6.17s · CLS **0.002 → 0.000**.
- **الباقة/الفئة لم يُعَد قياسهما بعد الخطوط**؛ آخر رقم موثّق لهما 70/17.77s و71/17.17s. كوميت استضافة Tajawal/Great Vibes ذكر أن Lighthouse تعذّر بسبب `NO_FCP` وأن أرقام Rubik/Cairo هي المرجع.

**ملاحظات قياس:**
- استعلامات DB العامة: **76/66/54/62** قبل → **17 (بارد)/15 (دافئ) · 32 · 19 · 17** بعد؛ أقصى تزامن 10 → 3–5.
- TTFB المحلي (176–524ms) **غير تمثيلي للإنتاج** (القاعدة بعيدة).
- INP غير قابل للقياس في Lighthouse المخبري؛ استُخدم TBT بديلًا. القياس الميداني غير متاح.
- CLS الرئيسية بقي 0.190 في جدول البند 5 بسبب Web font swap، ثم صار 0.000 بعد الخطوط ذاتية الاستضافة.
- LCP الباقة/الفئة محكوم بصور التاجر (2.36 MB PNG + 468 KB WebP)، وليس بالكود؛ خط أنابيب الصور بند لاحق.

### 4.2 SEO قبل/بعد

| المحور | قبل (جرد 22-10-2026) | بعد | التحقق |
|---|---|---|---|
| title/description/canonical/OG | لا حقن لكل متجر في أول HTML | حقن لكل متجر في dev/prod | `seo.test` 19 · `seoRoutes` 16 · حي 9/9 |
| JSON-LD | لا شيء | WebSite/Product/BreadcrumbList/CollectionPage/ItemList | حي: Product + Breadcrumb + السعر/التوفر/الصورة |
| robots/sitemap | لا شيء | `/robots.txt` + `/sitemap.xml` لكل مضيف، `Vary: Host` + `X-Store-Id` | حي 9/9 + A/B لمتجرين |
| المسارات الخاصة | 200 قابلة للفهرسة | `noindex` ترويسة+meta للسلة/الدفع/اللوحة/المحرر/المعاينة | دليل HTTP محلي موثّق |
| كيانات مفقودة/مضيف غير محلول | soft 404 قابل للفهرسة | 404 + noindex للمفقود، 503 + noindex لفشل الحل | حي + دليل محلي |
| متجر معطّل | قابل للعرض/الفهرسة | يُستبعد من الحل العام ومن sitemap | `isActive` + اختبارات |
| canonical | من `Host`/`X-Forwarded-Proto` الخام | من `APP_BASE_DOMAIN` الموثوق فقط | حي + `publicOrigin` 5 |
| روابط البريد/التنزيل | تقبل `baseUrl` من الكليان | أصل المتجر الموثوق | `667c215` |
| الباقة/الفئة | meta المتجر فقط | meta + JSON-LD + sitemap | `6b45cf6` |
| فهرسة Google | — | **لم تُتحقق** | لا إنتاج/لا Search Console |

---

## 5) الاختبارات النهائية

### 5.1 الأوامر النهائية (شُغّلت فعليًا قبل التقرير)

| الأمر | النتيجة |
|---|---|
| `pnpm check` | **0 أخطاء** |
| `pnpm test` | **674 ناجح · 5 متخطّى · 0 فاشل (679 اختبارًا)** — **98 ملفًا ناجحًا · 4 متخطاة (102)** |
| `pnpm build` | **ناجح** — `dist/index.js` 877.8 kB؛ تحذير Rollup عن chunks >500 kB (shiki/mermaid كسولة، ليست في الحزمة الأولية للمتجر) |
| سكربتات التحقق الحية | **105/105 PASS** + تدقيق لقطات (أدناه) |
| مزامنة Git | `main == origin/main` عند `a6a257b` قبل كتابة التقرير |

### 5.2 الاختبارات المتخطاة (5) وأسبابها

| الملف | السبب |
|---|---|
| `server/googleOAuth.test.ts` | يحتاج `GOOGLE_OAUTH_CLIENT_ID/SECRET` وendpoint Google حقيقي؛ `describe.skipIf` عند غياب الاعتماد حتى لا يفشل محليًا/CI |
| `server/metaOAuthCredentials.test.ts` | يحتاج `META_OAUTH_CLIENT_ID/SECRET` وتحققًا من Meta؛ `describe.skipIf` |
| `server/metaMcpCredentials.test.ts` | `it.skipIf(RUN_META_CREDENTIALS_TEST !== "1")` — اختبار اعتماد Meta MCP اختياري |
| `server/metaUserAccessToken.test.ts` | `it.skipIf(RUN_META_USER_TOKEN_TEST !== "1")` — يحتاج `META_ADS_USER_ACCESS_TOKEN` حقيقيًا |
| `server/shopify.smoke.test.ts` | يتخطى عند غياب `SHOPIFY_STORE_DOMAIN` و`SHOPIFY_STOREFRONT_API_ACCESS_TOKEN` |

> **مهم:** الفشل الثمانية القديمة لم تُخفَ؛ أُصلحت mocks/عقود واجهات المتجر والطلبات، وأُضيف gating للاختبارات الخارجية. النتيجة الحالية **0 فاشل**.

### 5.3 السكربتات الحية ونتائجها (شُغّلت على قاعدة التطوير `abdou_store_dev`)

| السكربت | النتيجة | ملاحظة |
|---|---|---|
| `storefront-versions-check.ts` | **12/12 PASS** | نشر/تفرّد/فصل مسودة/تراجع V1→V4/احتفاظ/لقطة فاسدة/تنظيف 0 |
| `storefront-concurrency-check.ts` | **13/13 PASS** | اتصالان متزامنان، قفل صف، CONFLICT بلا كتابة، نشر+تراجع متزامنان، تنظيف 0 |
| `checkout-pricing-check.ts` | **6/6 PASS** | offerId لمتجر آخر، maxUses، تجاهل `priceOverride`, Upsell، rollback 0 |
| `digital-file-preserve-check.ts` | **6/6 PASS** | حفظ بلا لمس الملف، نسخة، rollback 0 |
| `orders-concurrency-check.ts` | **41/41 PASS** | خصم مرة واحدة، ندرة مخزون، أرقام فريدة، Round-robin 4/4، إرسال مزدوج، عروض كمية، ويب هوك مكرر، قفل الهاتف، تنظيف 0 |
| `seo-check.ts` | **9/9 PASS** | metadata/canonical/OG/JSON-LD/Breadcrumb/sitemap/robots/noindex/404/تنظيف |
| `public-payload-check.ts` | **11/11 PASS** | عزل متجرين، حذف حقول التكلفة/الملفات الرقمية، منتج متجر آخر لا يُحَل، تنظيف |
| `call-center-flush-check.ts` | **7/7 PASS** | سيرفر اختبار Express+tRPC بـ`appRouter` الحقيقي وsuperjson: نفس جسم flush `{json:{token,orderId,fulfillmentStatus}}` → HTTP 200، `confirmed` يغيّر DB ويخصم المخزون 10→9، `cancelled` يغيّر DB بلا مسّ المخزون، تنظيف 0 |
| `storefront-snapshots-audit.ts` | **متجر واحد · 41 نسخة strict-valid · 0 drops** | قراءة فقط |

**اختبار الخطوة الصغيرة الجديدة (Call Center):** `client/src/pages/CallCenter.ui.test.tsx` → **9/9** تشمل: فتح تأكيد قبل الإجراء، عدم الإرسال قبل انتهاء العشر ثوانٍ، الإرسال بعدها، اشتراط التأكيد لـ«إلغاء» و«لم يرد»، «تراجع» يلغي الإرسال، pagehide يرسل مرة واحدة فقط، hidden يرسل فورًا، unmount يرسل، وطلبان مختلفان لا يتداخلان. **لم تُختبر يدويًا على هاتف فعلي.**

**اختبار تكامل الـflush (HTTP فعلي + DB):** `scripts/call-center-flush-check.ts` → **7/7 PASS**؛ يرفع سيرفر Express+tRPC حقيقياً على `appRouter` (superjson) ويرسل نفس جسم `fetch keepalive` إلى `/api/trpc/callCenter.updateOrderStatus`، ويثبت تبدّل الحالة فعلاً في DB: `confirmed` (مع خصم المخزون 10→9 مرة واحدة) و`cancelled` (بلا خصم)، ثم حذف كل صفوف probe والتحقق من صفر بقايا.

**حارس بيئة الإنتاج:** `server/_core/productionEnvGuard.test.ts` → **7/7** (production بلا سر يرفض · سر ضعيف يرفض · سر fallback يرفض · `DATABASE_URL`/`APP_BASE_DOMAIN` غير الصالحين يرفضان · development يبقى يخدم · بيئة إنتاج مكتملة تُقبل · لا fallback ثابت + الحارس موصول بالبدء).

**لم يُجرَ أي اختبار بشري على جهاز حقيقي:** كل فحوص الهاتف/الواجهات أُجريت headless آليًا؛ اختبار الجهاز الحقيقي أجّله المالك وصار **بوابة إلزامية قبل الإطلاق**.

---

## 6) الأخطاء والمخاطر المعروفة

- **تحذير اختبار (غير فاشل):** مفتاح مكرر `getCallCenterDistributionSettings` داخل `server/routers/callCenter.test.ts` — دين تقني اختباري، لا يؤثر على النتيجة.
- **الهجرة 0069 طُبّقت قبل الموافقة** (`call_center_settings`)؛ أُقرّت رجعيًا بشرط خطة تراجع موثقة. لا هجرات أخرى في Phase 6.
- **حادثة probes سابقة:** صفوف probe كُتبت على متجر حقيقي ثم حُذفت بمعرّفاتها؛ أعيد بناء سكربتات التحقق لتستخدم متاجر `probe*` مخصصة فقط وتتحقق من التنظيف.
- **انحراف مخطط `stores`:** `slug varchar(180)` مقابل `varchar(80)` في `schema.ts`، وفهرس UNIQUE إضافي `stores_owner_slug_unique` غير موجود في snapshot. لم يُوحَّد.
- **لا سجل حركات مخزون (`stock_movements`)** ولا شاشة تسوية مخزون؛ SQL مقترح غير مطبّق.
- **الطلبات القديمة** التي فيها عرض كمية بلا snapshot `kind:"inventory"` قد تُخصم عند تأكيدها بـ`item.quantity` بدل مضاعف العرض.
- **الاحتفاظ (200/50) خطة فقط:** لا حذف تلقائي، ولا مهمة مجدولة، ولا كسر مراجع `fromVersion/toVersion` مُختبر.
- **كاش `publicConfig` 15s لكل عملية:** في تعدد النسخ قد تبقى نسخة قديمة حتى 15s، والإبطال الفوري مضمون على نفس العملية فقط.
- **`JWT_SECRET` مفتاح واحد** لتوقيع الجلسة وتشفير أسرار الشركات/Connecteurs وروابط `/api/media`؛ تدويره يكسر القراءة.
- **`trust proxy` غير مضبوط:** `req.ip` قد يكون عنوان البروكسي؛ حد IP أرضية عالية فقط.
- **Call Center Quick Actions:** التأكيد والتراجع في الواجهة فقط (client-side). التراجع نافذة 10s تُلغي الإرسال قبل تنفيذه. عند pagehide/visibility hidden/unmount يُرسَل المعلق **فورًا** عبر `fetch` بـ`keepalive: true` (وليس إلغاءً)، مع حارس يمنع الإرسال المزدوج. لا يوجد تراجع سيرفري بعد الإرسال، وفشل الشبكة أثناء الإرسال قد يمنع تطبيق الإجراء (تظهر رسالة إن كانت الصفحة مرئية). جدول سطح المكتب/المحدد `select` ما زال يغيّر الحالة فورًا؛ التغيير يستهدف أزرار الهاتف السريعة فقط.
- **إجراءات Call Center المعلقة عند المغادرة best-effort بلا outbox:** الإرسال عند pagehide/visibility hidden/unmount يعتمد على `fetch keepalive` فقط بلا تأكيد تسليم؛ انقطاع الإنترنت وقت المغادرة قد يفقد الإجراء بصمت والموظف يظن أنه تأكد/أُلغي. المقترح (غير منفّذ): تخزين الإجراء محليًا (localStorage/IndexedDB) وإعادة المحاولة عند العودة أو تنبيه واضح للمستخدم.
- **بناء الإنتاج** يضم chunks كبيرة (shiki/mermaid) رغم أنها كسولة؛ تحذير Rollup فقط، لا يمس الحزمة الأولية.
- **`.env` المحلي** يحتوي `dev_owner_001` و`VITE_FRONTEND_FORGE_API_URL` لخدمة Manus؛ ليس اتصال DB لكنه يعني بقاء اعتماد تخزين/AI خارجي.
- **لا Admin override، وإشعارات Call Center لكل الموظفين** بدل المعيَّن (بنود مفتوحة).
- **ثيم الصفحات الداخلية** غير مطبَّق؛ المنتج/الباقة/الفئة/السلة/الدفع/الشكر على المكوّنات القديمة.
- **تباين الصفحات القديمة:** 13/3/3 مخالفة (أبرزها `--warm #DE7C2A` و`#9AA49E`).
- **أهداف اللمس في المتجر:** أزرار السلة 36–42px، روابط تذييل 18–20px، عينات ألوان المحرر 24–32px.
- **جداول المنتجات/ProShip/الباقي** على الهاتف ما زالت P1 وتحتاج نفس `ResponsiveView`.

---

## 7) قائمة ما قبل الإطلاق مرتبة بالأولوية

| الأولوية | البند | الجهد | الخطر | ملاحظات |
|---|---|---|---|---|
| **P0** | قاعدة إنتاج مستقلة نهائيًا في منطقة أوروبية + IP Allowlist/PrivateLink | كبير | **حرج** | القاعدة الحالية تطويرية (`abdou_store_dev`)؛ لا إنتاج بعد |
| **P0** | بيئة staging مستقلة لاختبار الإطلاق والهجرات قبل الإنتاج | متوسط | **عالٍ** | لا توجد حاليًا؛ مطلوبة لاختبار النشر والتراجع |
| **P0** | نسخ احتياطي تلقائي + تمرين استرجاع موثّق | متوسط | **حرج** | ليس مجرد نسخة موجودة؛ يجب إثبات الاسترجاع |
| **P0** | المراقبة: تتبع أخطاء + سجلات + تنبيهات فشل الطلبات والويب هوك + uptime | متوسط | **عالٍ** | لا مراقبة إنتاجية حاليًا |
| **P0** | اختبار الأجهزة الحقيقية كبوابة إطلاق | متوسط | **عالٍ** | **لم يُجرَ أي اختبار بشري**؛ المالك أجله وصار بوابة إلزامية |
| **P0** | الامتثال القانوني (قانون 18-07): تصريح مسبق للهيئة الوطنية، ترخيص نقل المعطيات للخارج، سياسة خصوصية وشروط استخدام، حذف/تصدير بيانات الزبائن | كبير | **حرج** | بلا تنفيذ — يحتاج مختصًا قانونيًا/تنفيذيًا |
| **P0** | سيرفر إنتاج + دومين + TLS + `NODE_ENV=production` + حذف/تعطيل `dev_owner_001` | متوسط | **حرج** | `/api/auth/dev-login` fail-closed بالفعل، لكن يجب ضمان البيئة وعدم شحن المستخدم |
| **P0** | تخزين/CDN مستقلان عن Manus/Forge + التحقق من مدة `presign/get` | كبير | **عالٍ** | `/manus-storage` يرجع 307 في الإنتاج مع Forge، والأداء غير مُقاس |
| **P0** | دورة زبون وهمي كاملة من الألف للياء على بيئة تشبه الإنتاج | متوسط | **عالٍ** | يشمل COD، المخزون، Call Center، التنزيل الرقمي، الويب هوك |
| **P1** | بريد المعاملات: SPF/DKIM + تجربة بريد التنزيل end-to-end | متوسط | **عالٍ** | فشل البريد يفقد روابط التنزيل |
| **P1** | تطبيق ثيم المتجر على الصفحات الداخلية (منتج/باقة/فئة/سلة/دفع/شكر) | متوسط | متوسط | خطة التوكنات في `docs/pre-launch-checklist.md` |
| **P1** | خط أنابيب الصور: ضغط + WebP/AVIF + أحجام + `srcset/sizes` | كبير | **عالٍ** | LCP الباقة/الفئة 17–18s بسبب 2.36MB PNG + 468KB WebP |
| **P1** | تحويل جداول المنتجات وProShip وبقية اللوحة إلى `ResponsiveView` | كبير | متوسط | الطلبات وCall Center منجزان؛ كل جدول يحتاج مصفوفة تكافؤ |
| **P1** | فصل `SECRETS_ENCRYPTION_KEY` عن `JWT_SECRET` + `keyVersion` + إعادة تشفير | متوسط | **عالٍ** | تدوير JWT يكسر أسرار الشركات المخزنة |
| **P1** | Admin override + مراجعة الأدوار/الصلاحيات السيرفرية | متوسط | متوسط | لا يوجد override حاليًا |
| **P1** | التحقق من CDN/edge cache وإبطال النشر على تعدد النسخ | متوسط | **عالٍ** | اختبار multi-instance لم يُجرَ |
| **P1** | إشعارات Call Center للمعيَّن فقط | صغير | منخفض | بدل إرسالها لكل الموظفين |
| **P1** | Outbox لإجراءات Call Center المعلقة عند المغادرة (تخزين محلي + إعادة محاولة أو تنبيه عند العودة) | متوسط | متوسط | حاليًا best-effort بلا تأكيد تسليم؛ انقطاع الإنترنت عند المغادرة قد يفقد الإجراء |
| **P1** | تنفيذ احتفاظ `storefront_versions` (dry-run → تقرير → موافقة → سجل تدقيق) | متوسط | متوسط | 200 نسخة/50 أرضية؛ لا حذف الآن |
| **P1** | سياسة تنظيف الطلبات المتروكة + استبعادها من الإحصاءات/الربحية | صغير/متوسط | متوسط | تدقيق + اختبار صريح |
| **P1** | توحيد توكنات الصفحات القديمة (تباين AA) | متوسط | متوسط | دون تغيير هوية القوالب |
| **P1** | رفع أهداف اللمس في القوالب والمحرر | متوسط | متوسط | قرار كثافة تصميمي |
| **P1** | ضبط `trust proxy` بعدد hops الصحيح | صغير | متوسط | يؤثر على `req.ip` وحدود المعدل |
| **P1** | توحيد انحراف مخطط `stores` (slug/index) بهجرة مصرّح بها | متوسط | متوسط | لا تغيير بلا موافقة |
| **P2** | أرشفة/إسقاط جدول `store_product_offers` القديم | صغير | منخفض | التأكد من عدم وجود قرّاء |
| **P2** | `stock_movements` + إجراء تسوية مخزون يدوي | متوسط | متوسط | SQL مقترح غير مطبّق |
| **P2** | التحقق الإنتاجي من Meta Pixel/Meta OAuth/Google OAuth/Shopify | متوسط | **عالٍ** | الاختبارات متخطاة لغياب الاعتمادات |
| **P2** | قياس ميداني (RUM/CrUX/INP) وTTFB إنتاجي | متوسط | متوسط | أرقام Lighthouse محلية |
| **P2** | إعادة قياس Lighthouse للباقة/الفئة بعد الخطوط النهائية | صغير | منخفض | لم يُعَد بعد Tajawal/Great Vibes |

---

## 8) ما لم أستطع التحقق منه

- **الإنتاج:** لا بيئة إنتاج، لا قاعدة/سيرفر إنتاج، لا ضبط `NODE_ENV=production` فعلي، لا حذف/تعطيل `dev_owner_001`، لا DNS/TLS/نطاق مخصص.
- **قاعدة وسيرفر أوروبي:** قاعدة التطوير على TiDB Cloud (EU) لكن لم تُنشأ/تُختبر قاعدة إنتاج مستقلة، ولا نسخة احتياطية/استرجاع إنتاجيان.
- **CDN/Edge:** لا قياس أو اختبار لسلوك الكاش على الحافة، ولا `Vary: Host` عبر CDN حقيقي، ولا إبطال متعدد النسخ.
- **Forge/S3:** لم يُختبر `presign/get` ولا مدة صلاحيته ولا سلوك 307 الإنتاجي؛ القياسات استخدمت التخزين المحلي.
- **Meta Pixel / Meta OAuth / Google OAuth:** الاختبارات الخمسة متخطاة لغياب الاعتمادات/الأذونات؛ لم يُجرَ تحقق live من Graph API أو token endpoints.
- **Shopify:** smoke test متخطى لغياب `SHOPIFY_STORE_DOMAIN`/token.
- **شركات التوصيل الحقيقية:** Ecotrack/ProShip لم تُختبر APIs خارجيًا؛ التحقق على SQL/وحدات فقط.
- **فهرسة Google/SEO إنتاجي:** لم تُفحص Search Console ولا زحف فعلي؛ التحقق محلي/حي على بيانات تطوير.
- **الأداء الميداني:** لا CrUX/RUM ولا INP حقيقي؛ TTFB المحلي غير تمثيلي؛ الباقة/الفئة لم يُعَد قياسهما بعد آخر تغييرات الخطوط.
- **تعدد المستأجرين الحقيقي:** DNS/توجيه المضيف، WAF، حدود الحافة، وتعدد المتاجر الفعلي على الإنتاج لم تُختبر.
- **الأجهزة الحقيقية:** الفحص البصري عبر Chrome headless بعروض 390/768/1024/1440 وليس أجهزة فعلية، ولا Safari/Firefox. **لم يُجرَ أي اختبار بشري على جهاز حقيقي (المالك أجله، وصار بوابة إلزامية قبل الإطلاق).**
- **التراجع الفعلي للاحتفاظ:** سياسة 200/50 لم تُنفّذ حذفًا، ولم يُختبر كسر مراجع التدقيق عند حذف نسخة.
- **تعدد النسخ (multi-instance):** كاش `publicConfig` 15s وسلوك التعارض لم يُختبرا على أكثر من عملية.
- **الدفع/البريد الرقمي:** لم تُختبر دورة بريد التنزيل/الدفع الحقيقية end-to-end.
- **الواجهة الجديدة:** تأكيد/تراجع Call Center اختُبر آليًا (jsdom) + تكامل HTTP حي، لا يدويًا على هاتف؛ وسلوك الإرسال عند المغادرة مع انقطاع الشبكة (best-effort بلا outbox) لم يُختبر ميدانيًا.
- **البنية التشغيلية والامتثال:** لا staging، لا مراقبة/تنبيهات إنتاجية، لا بريد معاملات مُختبر (SPF/DKIM)، لا نسخ تلقائي/تمرين استرجاع، ولا مراجعة قانونية (قانون 18-07) — لم تُنفّذ ولم تُتحقق.

---

## 9) الخلاصة والتوقف

- Phase 6 مكتمل من ناحية الكود والاختبارات والتحقق الحي على قاعدة التطوير.
- أُصلحت الثغرات الثلاث عالية الخطورة وثغرات إضافية، وأُضيفت اختبارات حية/وحدات تمنع الانحدار.
- **الوسم `phase-6-complete` يُنشأ على كوميت التوثيق النهائي**، ولا توجد ملفات غير متعقبة متبقية.
- **التطبيق ليس جاهزًا للإنتاج بعد** حتى تُغلق بنود P0/P1 أعلاه: قاعدة/سيرفر/تخزين الإنتاج، `NODE_ENV=production`، خط أنابيب الصور، ثيم الصفحات الداخلية، والجداول المتبقية.
