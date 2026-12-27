# Phase 8 — إطلاق المتجر الخاص (متجر واحد)

> يُحدَّث هذا الملف بعد كل بند ويُcommit. لا migrations بلا موافقة صريحة، ولا تعديل على بنود خارج الترتيب.

## قرارات المالك المعتمدة (2026-12-25)

| القرار | القيمة المعتمدة |
|---|---|
| الاستضافة والنطاق | **متجر واحد على نطاق فرعي واحد** (`<slug>.<APP_BASE_DOMAIN>`) **بلا wildcard**؛ لا حاجة لنطاق جذر يحلّ المتجر ولا لنطاق مخصص لكل متجر. |
| التخزين | **تخزين محلي** في `file_storage/` على قرص دائم (بلا S3/R2/Manus Forge) مع خطة نسخ احتياطي للقرص. |
| قاعدة البيانات | **MySQL 8 على نفس السيرفر** (`DATABASE_URL` محلي/نفس المضيف). |
| الذكاء الاصطناعي (AI) | **مطفأ** للإطلاق (مفتاح تشغيل fail-closed افتراضيًا). |
| Google | **مطفأ** للإطلاق (تسجيل دخول Google وربط Gmail/Sheets). |
| التسجيل العام | **مغلق** (افتراضيًا في production). |
| البريد المعاملاتي | **مؤجل** (لا مزوّد بريد ولا «نسيت كلمة المرور» الآن؛ إعادة التعيين محليًا عبر سكربت). |

## حالة Phase 8

| البند | العنوان | الحالة |
|---|---|---|
| 8.1 | الأمان والحساب | مكتمل |
| 8.2 | سرعة صفحة المنتج + Accessibility (هذا اليوم) | مكتمل (وسم `phase-8.2`) |
| 8.3 | الصفحات القانونية وبيانات المتجر | مكتمل (وسم `phase-8.3`) |
| 8.4 | تجهيز الإطلاق (هجرة storePublicSettings + MySQL 8 + ملفات Linux + نسخ احتياطي + docs/deploy) | التجهيز مكتمل؛ **بانتظار موافقة الهجرة وتثبيت MySQL 8 للتحقق الحي** (وسم `phase-8.4`) |
| 8.4+ | بقية بنود الإطلاق | لم يبدأ |
| 8.6 | إعادة تشغيل الـAI بلا Manus (طبقة مزودين + برومبتات + حدود + مقارنة) | الكود والاختبارات وe2e مكتملة؛ **العينة الحية ومقارنة النماذج بانتظار مفتاح مزود صالح** (وسم `phase-8.6`) |

> **ترتيب الإطلاق المعتمد:** 8.2 = سرعة صفحة المنتج وAccessibility، ثم 8.3 = الصفحات القانونية وبيانات المتجر، ثم بقية بنود الإطلاق.

## خطة اليوم 8.2 — سرعة صفحة المنتج + Accessibility

0. **سكربت `create-owner`**: dry-run افتراضي ثم `--apply` لإنشاء حساب المالك ومتجره على قاعدة فارغة، وكلمة السر لا تُكتب في السجلات مطلقًا، مع اختبارات. والتأكد أن `main` ووسم `phase-8.1` مدفوعان.
1. **قياس baseline waterfall** على build الإنتاج (Slow 4G + CPU×4، 390×844، كاش بارد، 5 تشغيلات ووسيط): TTFB، JS، الخطوط، `publicGet`، `publicConfig`، الصور، LCP.
2. **تجارب تحسين واحدة واحدة**، وكل تجربة تبقى فقط إذا حسّنت القياس:
   - (أ) حقن بيانات المنتج في HTML مع تهريب آمن وعزل المتجر.
   - (ب) تخطي `publicConfig` عندما يكون الثيم محقونًا في HTML.
   - (ج) تقليل JS والخطوط في صفحة المنتج.
   - الهدف: LCP < 3s. إن لم يتحقق: شرح أين يمضي الوقت واقتراح الخيار التالي (مثل SSR) بلا تنفيذ.
3. **Accessibility**: فحص آلي ويدوي بلوحة المفاتيح لصفحة المنتج ونموذج COD وإصلاح المخالفات.
4. **التحقق**: `pnpm check` + `pnpm test` + `pnpm e2e`، تقرير قبل/بعد، commit لكل بند، push، وسم `phase-8.2`.
5. **قيود**: بلا migration، وبلا لمس `store-1`.

## خطة اليوم 8.1 — الأمان والحساب

1. **إغلاق التسجيل العام + إصلاح ربط كلمة السر ببريد موجود**
   - متغير `ALLOW_PUBLIC_REGISTRATION` (غير مضبوط = مغلق في `production`، مفتوح في dev/test فقط).
   - رفض `auth.register` عند وجود بريد مسبقًا **دون** ربط كلمة سر عليه (منع استحواذ الحساب) حتى يتوفر تحقق بريد لاحقًا.
   - إخفاء تبويب/زر إنشاء الحساب في `/login` عندما يكون التسجيل مغلقًا، وإخفاء زر Google عندما يكون Google مطفأً.
2. **حد محاولات تسجيل الدخول**
   - حدّ in-process على `auth.login` (per IP+email وper IP) عبر `checkRateLimit` الموجود، مع تصفير العدّاد بعد نجاح الدخول ورسالة 429 عربية.
3. **تغيير كلمة السر + إبطال الجلسات القديمة بلا migration + سكربت إعادة تعيين محلي**
   - `auth.changePassword` في الإعدادات؛ إبطال الجلسات القديمة عبر claim مشتق من `passwordHash` (`pwv`) في JWT الجلسة والتحقق منه عند كل طلب (لا migration).
   - `scripts/reset-password.ts`: dry-run افتراضي + `--apply` (مع `--password` أو توليد كلمة مؤقتة مرة واحدة).
4. **مفتاح تشغيل يطفي AI (واجهة وAPI) + عدم إرجاع `apiKey` + إيقاف مسار Manus SDK + إزالة `VITE_FRONTEND_FORGE_API_KEY`**
   - `AI_FEATURES_ENABLED` (افتراضي مغلق/fail-closed) + حارس مركزي في `invokeLLM`/`generateImage` + حارس على إجراءات AI في tRPC.
   - حقن حالة AI في HTML من السيرفر (`<meta name="app-ai-features">`) لإخفاء واجهات AI (القائمة، الشات، أزرار التوليد، مسارات AI) دون طلب شبكة إضافي.
   - إرجاع إعدادات AI بدون `apiKey` أبدًا.
   - إزالة استدعاء `sdk.authenticateRequest` من السياق وكل مسارات المصادقة؛ الاعتماد على جلسة `session` فقط؛ جدولة cron محلية بسر `CRON_SECRET`؛ حذف `sdk.ts`/Manus OAuth/أدوات Manus غير المستعملة.
   - حذف `Map.tsx` و`VITE_FRONTEND_FORGE_API_KEY` من العميل والوثائق/الإعدادات.
5. **تعديل اسم المتجر من الإعدادات + حذف مفاتيح الإشعارات الوهمية**
   - إجراء `stores.updateName` محصور بمالك المتجر النشط + إبطال كاش `publicConfig` بعد التعديل + حقل حفظ في `/settings`.
   - إزالة مفاتيح `Switch defaultChecked` غير المحفوظة من قسم الإشعارات واستبدالها بإشارة حقيقية إلى Connecteurs.
6. **التحقق**
   - اختبارات لكل بند + `pnpm check` + `pnpm test` + `pnpm e2e` + وسم `phase-8.1`.

## سجل التنفيذ

### 8.2.0 — سكربت `create-owner` + تأكيد الدفع
- commit `e730d38` (والترتيب في `533e09d`)
- `scripts/create-owner.ts`: dry-run افتراضي ثم `--apply`؛ يرفض قاعدة غير فارغة؛ كلمة المرور تُقرأ من `OWNER_PASSWORD` أو `--password-stdin` فقط ولا تُطبع في أي مخرج/سجل؛ إنشاء حساب المالك ببريد + bcrypt hash ثم المتجر عبر `createStoreWithDefaultStorefront` (Modern v1 + draft v1) مع تراجع عن المستخدم عند فشل إنشاء المتجر.
- `server/createOwner.ts`: منطق قابل للاختبار (تحليل الوسائط، التحقق، العزل عن المتجر المحجوز `store-1`، التنفيذ والتراجع).
- اختبارات: `server/createOwner.test.ts` (10) + `server/createOwnerScript.contract.test.ts` (3) + `server/storeCreation.test.ts` (7).
- فحص حي: `scripts/create-owner-check.ts` على قاعدة مؤقتة فارغة (schema منسوخ، ثم تُحذف): **11/11 PASS** (dry-run بلا كتابة، رفض `--apply` بلا كلمة سر، إنشاء مالك واحد بكلمة سر hash، متجر واحد مع Modern v1 + draft v1، عدم ظهور كلمة السر/hash في المخرج، رفض التشغيل الثاني على قاعدة غير فارغة). التشغيل على قاعدة التطوير الحالية رفض بأمان (`مستخدمون: 4 · متاجر: 21`) بلا كتابة.
- تأكيد الدفع: `main` عند `d8e9ea7` ووسم `phase-8.1` مدفوعان إلى `origin` (تحقق `git ls-remote`).

### 8.2.1 — قياس baseline waterfall لصفحة المنتج (الإنتاج)
- commit: `e2e/waterfall.ts` (سكربت القياس المعزول؛ fixture مؤقت يُنشأ ويُحذف؛ `store-1` checksum قبل/بعد `f0d44fab77f2` بلا تغيير؛ لا migration).
- الظروف: `pnpm build` + `node dist/index.js`، Slow 4G (150ms RTT · 200KB/s down · 93.75KB/s up) + CPU×4، 390×844 DPR1، كاش متصفح بارد لكل تشغيل (context جديد + CDP cache disabled + clearBrowserCache)، 5 تشغيلات ووسيط. صورة المنتج: 930×900 عبر `processAndStoreImage` (WebP بـ`srcset`).
- وسيط LCP عبر التشغيلات: **6,652ms** (التشغيلات: 8,516 · 6,524 · 6,632 · 6,652 · 6,772). عنصر LCP: `IMG.aspect-square.w-full` (variant `w640`).
- تفصيل الوسيط:

| المقياس | الوسيط |
|---|---|
| TTFB (HTML) | 645ms (التشغيل الأول بارد السيرفر: 1,804ms) |
| نهاية HTML | 667ms |
| FCP | 3,216ms |
| DOMContentLoaded / load | 2,600ms / 2,608ms |
| LCP / CLS | 6,652ms / 0 |
| JS | 244,676B في 17 طلبًا (ينتهي عند 3,168ms) |
| CSS | 37,822B (طلب واحد) |
| الخطوط | 68,416B في طلبين (Rubik Arabic 32,768 + Latin 35,648؛ تنتهي 1,870ms) |
| الصور | 273,792B في طلبين (`w640` 232,478 + `w320` 41,314؛ تنتهي 6,624ms) |
| ملفات JSON للعنوان | 360,316B في طلبين (`algeria_cities` 348,045 + `ecotrack_bureaux` 12,271) |
| طلبات API | 3 طلبات = 3,531B |
| `publicConfig` + `publicGet` | مجمّعان في طلب واحد (`storefront.publicConfig,products.publicGet`) = 1,944B، يبدأ 3,218ms وينتهي 3,706ms (مدة 520ms) |
| إجمالي الطلبات / البايتات | 28 / 990,397B |

- أين يمضي الوقت في baseline: TTFB الخادم (حل المتجر + استعلام SEO للمنتج + حل إعداد المتجر للثيم) ثم تنزيل/تفسير 244KB JS + 38KB CSS + 68KB خطوط (JS ينتهي ~3.2s) ← طلب `/api/trpc` المجمّع (~3.2s→3.7s) ← رسم React ثم طلب صورة LCP (`w640` 232KB) الذي ينافسه تنزيل 360KB JSON لنموذج COD يبدأ فور mount (ينتهي ~6.6s). النتيجة LCP وسيط 6,652ms.
- الملفات: `e2e/waterfall.ts`؛ النتيجة الخام في `e2e-artifacts/waterfall/baseline.json` (مجلد artifacts غير متتبَّع).

### 8.2.2 — التجربة (أ): حقن بيانات المنتج في HTML (مقبولة)
- `server/storefrontBootHtml.ts` (جديد): استخراج/إعادة استخدام المنتج العام المحصور بـ`store.id` من SEO guard أو `getPublicStoreProduct(id, store.id)`؛ رفض أي `storeId` مختلف؛ تنقية بـ`toPublicProduct` (إزالة حقول التكلفة والمراجع الرقمية)؛ تسلسل JSON مع تهريب `< > & U+2028 U+2029` (`\u003c`...) وحقن `<script id="sf-boot-product" type="application/json">` قبل `</body>` (idempotent + CSP nonce)؛ أي فشل يترك HTML كما هو.
- `server/_core/vite.ts`: الحقن في dev وproduction بعد حقن الثيم.
- `client/src/lib/productBoot.ts` + `client/src/pages/ProductLanding.tsx`: قراءة الحمولة والتحقق من `id` وتطابق المصفوفات، ثم `initialData` + `staleTime: 30s` لاستعلام `products.publicGet` (إزالة انتظار الطلب في أول رسم).
- اختبارات: `server/storefrontBootHtml.test.ts` (5: تهريب XSS/`</script>`، إزالة حقول خاصة، idempotent/nonce، رفض مسارات/طرق/متاجر مختلفة، فشل resolver) + `client/src/lib/productBoot.test.ts` (3: id صحيح/مختلف/JSON تالف/نوع خاطئ/مفقود) + `ProductLanding.ui.test.tsx`.
- القياس بعد التجربة (نفس الظروف، 5 تشغيلات ووسيط): **LCP = 6,080ms** (التشغيلات: 7,772 · 6,080 · 6,132 · 5,516 · 5,644) مقابل 6,652ms baseline → **−572ms (−8.6%)**. `publicGet`: **0 طلبات** (كان ضمن batch بحجم 1,944B)؛ طلبات API 3→2 (3,531B→2,618B)؛ `publicConfig` صار داخل batch الإعدادات (1,695B، 721ms)؛ إجمالي الطلبات 27؛ JS 244,919B؛ الخطوط 68,416B؛ الصور 274,418B؛ TTFB 808ms؛ `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- القرار: **إبقاء التجربة** (تحسّن LCP وإزالة طلب `publicGet`). النتيجة الخام: `e2e-artifacts/waterfall/exp-a-product-boot.json`.

### 8.2.3 — التجربة (ب): تخطي `publicConfig` عند حقن الثيم من الخادم (مقبولة)
- `client/src/components/StorefrontThemeRoot.tsx`: استعلام `storefront.publicConfig` أصبح `enabled: !serverThemed`؛ عند وجود `<meta name="sf-theme-active">` لا يُرسل الطلب إطلاقًا وتعتمد الصفحة على متغيرات `--sf-*` المحقونة في `<head>` (وبدونها يبقى الاستعلام مفعّلًا كالسابق).
- اختبارات: `StorefrontThemeRoot.ui.test.tsx` (5؛ أُضيف التحقق من `enabled:false` مع وسم الثيم و`enabled:true` بدونه وعدم وجود inline style) + `ProductLanding.ui.test.tsx`.
- القياس بعد التجربة (5 تشغيلات ووسيط): **LCP = 6,016ms** (التشغيلات: 7,396 · 5,904 · 6,016 · 5,784 · 6,236) مقابل 6,080ms بعد (أ) → **−64ms (−1.05%، ضمن ضجيج الشبكة)**؛ لكن `publicConfig`: **0 طلبات** (كان 1,695B داخل batch الإعدادات)، وطلبات API بالبايتات 2,618B→1,591B (−39%)؛ إجمالي الطلبات 27؛ JS 244,929B؛ الخطوط 68,416B؛ الصور 274,188B؛ TTFB 636ms؛ `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- القرار: **إبقاء التجربة** (إزالة طلب `publicConfig` وخفض بايتات API؛ تحسّن LCP طفيف ضمن الضجيج). النتيجة الخام: `e2e-artifacts/waterfall/exp-b-skip-public-config.json`.

### 8.2.4أ — التجربة (ج-1): تقليل JS صفحة المنتج (مقبولة)
- `client/src/App.tsx`: إزالة `TooltipProvider` من غلاف التطبيق العام (لم يكن مستخدمًا في صفحات المتجر؛ `Tooltip`/`sidebar` يوفّران provider خاصًا بهما) → توقف تحميل `radix-vendor` (42,374B) في صفحة المنتج.
- `client/src/components/FloatingChatbot.tsx`: استبدال `Button` (يعتمد `@radix-ui/react-slot`) بزر `<button>` أصلي بنفس التنسيق والوصولية → إزالة حزمة `button` (1,400B) من صفحة المنتج.
- اختبار عقد: `client/src/components/storefrontBundle.contract.test.ts` + `FloatingChatbot.ui.test.tsx` + `ProductLanding.ui.test.tsx` + `StorePublic.ui.test.tsx`.
- القياس بعد (ج-1) (5 تشغيلات ووسيط): **LCP = 5,940ms** (6,828 · 5,652 · 5,940 · 5,260 · 5,956) مقابل 6,016ms بعد (ب) → **−76ms (−1.3%)**؛ **JS 201,155B (−43,774B / −17.9%)** في 15 طلبًا بدل 17؛ إجمالي الطلبات 25؛ الخطوط 68,416B؛ الصور 274,502B؛ API 1,585B؛ `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- القرار: **إبقاء التجربة**. النتيجة الخام: `e2e-artifacts/waterfall/exp-c1-js.json`.

### 8.2.4ب — التجربة (ج-2): تقليل خطوط صفحة المنتج (مقبولة مع ملاحظة بصرية)
- `shared/storefront/themeDefaults.ts`: `STOREFRONT_RUBIK_STACK` يستخدم `"Rubik Storefront"` (عربي فقط) ثم `"Rubik Fallback"` المطابق للمقاييس (Arial/Roboto/Segoe) ثم Tajawal/system؛ اللوحة تبقى على `"Rubik"` كاملًا (عربي+لاتيني).
- `client/src/index.css`: إضافة `@font-face "Rubik Storefront"` بـ`rubik-arabic.woff2` ونفس `unicode-range` العربي (الملف نفسه؛ لا أصل جديد).
- `client/index.html`: إزالة preload `rubik-latin.woff2` فقط (يبقى preload العربي).
- الاختبارات: `themeResolve.test.ts` + `designTokens.test.ts` + `storefrontThemeHtml.test.ts` + `sectionStyle.test.ts` (40 ناجح).
- القياس بعد (ج-2) (5 تشغيلات ووسيط): **LCP = 5,268ms** (6,900 · 5,284 · 5,136 · 5,072 · 5,268) مقابل 5,940ms بعد (ج-1) → **−672ms (−11.3%)**؛ الخطوط **32,768B** مقابل 68,416B (**−35,648B / −52%**)؛ إجمالي الطلبات 24؛ إجمالي البايتات 909,369B؛ JS 201,176B؛ الصور 273,380B؛ JSON 360,316B؛ TTFB 591ms؛ CLS 0؛ `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- القرار: **إبقاء التجربة** (تحسّن LCP ملموس؛ ملاحظة بصرية: الأرقام/اللاتينية في المتجر تستخدم الآن `Rubik Fallback` المطابق للمقاييس بدل وجه Rubik اللاتيني، واللوحة لا تتأثر). النتيجة الخام: `e2e-artifacts/waterfall/exp-c2-fonts.json`.

### 8.2.4ج — نتيجة الهدف LCP < 3s (لم يتحقق)
- أفضل نتيجة بعد التجارب الثلاث: **LCP وسيط 5,268ms** (من 6,652ms baseline؛ −1,384ms / −20.8%). الهدف <3s **لم يتحقق**.
- أين يمضي الوقت (وسيط ج-2): TTFB 591ms ← تنزيل/تفسير 201KB JS + 38KB CSS + 33KB خطوط تحت Slow 4G وCPU×4 حتى نهاية JS ~2.66s ← تحميل chunks المسار (~0.4s) ← React يرسم ثم يطلب صورة LCP (`w640` = 232KB) بالتوازي مع **360KB JSON** لمواقع COD (`algeria_cities` يُجلب فور mount) + `w320` 41KB ← تنزيل ~909KB إجماليًا عند 200KB/s + RTTs = ~5.27s. العميل SPA لا يستطيع طلب صورة LCP قبل تنفيذ JS.
- الخيار التالي المقترح (بلا تنفيذ الآن): **SSR/SSG لصفحة المنتج** (HTML يحتوي العنوان/السعر/الصورة مع `<link rel="preload" as="image" imagesrcset>` لصورة LCP) + **تأجيل تحميل JSON مواقع COD** حتى تفاعل المستخدم مع النموذج/الوصول إليه، ثم إعادة القياس بنفس السكربت قبل أي اعتماد.

### 8.2.5 — Accessibility: صفحة المنتج + نموذج COD
- أداة الفحص: `e2e/a11y-audit.ts` (fixture بمنتج + صورتين + متغيّرين، production build، 390×844): فحص DOM آلي (لغة/اتجاه/عنوان، h1 وترتيب العناوين، landmarks، أسماء العناصر التفاعلية، تسميات الحقول، alt الصور، IDs مكررة، مراجع ARIA معلّقة، aria-pressed/aria-controls، أسماء الحوارات) + فحص شجرة AX عبر CDP + **جولة لوحة مفاتيح حقيقية** (Tab لكل العناصر القابلة للتركيز، مؤشر التركيز، Enter/Space للأكورديون والاختيارات، والتحقق من انتقال التركيز لأول حقل غير صالح عند إرسال COD فارغ).
- نتيجة baseline (`e2e-artifacts/a11y/baseline-a11y.json`): **12 مخالفة** — زرّا صور مصغّرة بلا اسم (ووردا أيضًا كعقدتين بلا اسم في AX)، زرّا طريقة التوصيل بلا `aria-pressed`، زرّا المتغيّرات بلا `aria-pressed`، 5 أزرار FAQ بلا `aria-controls`. الجولة: 22/22 عنصرًا قابلًا للتركيز تم الوصول إليها، ولا مشاكل في مؤشر التركيز، والتحقق من COD والـFAQ والدلالات الأخرى سليمة.
- الإصلاحات:
  - `client/src/pages/ProductLanding.tsx`: `type="button"` + `aria-label="عرض الصورة N من M"` + `aria-pressed` للصور المصغّرة؛ `role="group"` + `aria-label` + `aria-pressed` للمتغيّرات؛ `id`/`aria-controls` لأزرار FAQ ولوحات `role="region"` + `aria-labelledby` + `hidden` عند الإغلاق.
  - `client/src/components/DirectCodOrderForm.tsx`: `aria-pressed` لزرّي «إلى المنزل»/«إلى المكتب».
  - `client/src/components/MessageOrderWidget.tsx`: `aria-label` لزر إغلاق نافذة الرسالة.
  - اختبارات: `ProductLanding.ui.test.tsx` (حالة جديدة للأسماء/aria-pressed/FAQ).
- نتيجة بعد الإصلاح (`e2e-artifacts/a11y/after-a11y.json`): **0 مخالفات**؛ 22/22 عنصرًا قابلًا للتركيز، مؤشر تركيز ظاهر للجميع، Enter/Space يعملان لاختيار التوصيل والمتغيّرات والـFAQ، وإرسال COD فارغ ينقل التركيز لأول حقل غير صالح برسالة صالحة؛ `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- ملاحظة: الفحص «اليدوي بلوحة المفاتيح» نُفّذ آليًا بمفاتيح لوحة مفاتيح حقيقية في Chromium عبر Playwright؛ اختبار جهاز/بشر حقيقي ما زال ضمن بوابة ما قبل الإطلاق المؤجلة.

### 8.2.6 — التحقق النهائي والتقرير قبل/بعد (Phase 8.2)
- **`pnpm check` ✅** (tsc --noEmit).
- **`pnpm test` ✅** — 153 ملفًا ناجحًا + 4 متخطاة (157)؛ 967 اختبارًا ناجحًا + 5 متخطاة (972).
- **`pnpm e2e` ✅** — **14/14 PASS** (artifacts: `e2e-artifacts/20261225190758-j4ra`)، `cleanup stores=17 leftovers=0 store1Unchanged=true`، checksum `store-1` `f0d44fab77f2` قبل وبعد.
  - تحديث سيناريو `H-theme-first-paint-regression`: بعد حقن بيانات المنتج صار أول رسم يعرض محتوى المنتج فورًا بدل الـspinner؛ الفحص الآن يؤكد وجود عنصر مرسوم فعلًا بلون `--sf-color-primary` (`rgb(200, 30, 30)`) مع بقاء فحوصات الثيم المحقون في `<head>` وعدم وجود inline style مبكر.
- **ملخص قبل/بعد (وسيط 5 تشغيلات، Slow 4G + CPU×4، 390×844، كاش بارد):**

| المرحلة | LCP | JS | الخطوط | الطلبات | إجمالي البايتات | `publicGet` | `publicConfig` |
|---|---|---|---|---|---|---|---|
| baseline | 6,652ms | 244,676B | 68,416B | 28 | 990,397B | 1 (1944B batch) | 1 (نفس batch) |
| (أ) حقن بيانات المنتج | 6,080ms | 244,919B | 68,416B | 27 | 990,798B | 0 | 1 (1695B مع batch آخر) |
| (ب) تخطي publicConfig | 6,016ms | 244,929B | 68,416B | 27 | 989,564B | 0 | 0 |
| (ج-1) تقليل JS (Radix) | 5,940ms | 201,155B | 68,416B | 25 | 946,103B | 0 | 0 |
| (ج-2) تقليل الخطوط | **5,268ms** | 201,176B | **32,768B** | **24** | **909,369B** | 0 | 0 |

- **الهدف LCP < 3s: لم يتحقق.** أفضل نتيجة 5,268ms (تحسّن −1,384ms / −20.8% عن baseline). أين يمضي الوقت: TTFB 591ms + تنزيل/تفسير 201KB JS و38KB CSS و33KB خطوط تحت Slow 4G وCPU×4 (نهاية JS ~2.66s) + chunks المسار (~0.4s) + React يرسم ثم يطلب صورة LCP (232KB) بالتوازي مع 360KB JSON لمواقع COD يُجلب فور mount + 41KB صورة مصغّرة؛ إجمالي 909KB عند 200KB/s مع RTTs ≈ 5.27s. SPA لا يستطيع طلب صورة LCP قبل تنفيذ JS.
- **الخيار التالي المقترح (بلا تنفيذ):** SSR/SSG لصفحة المنتج مع `<link rel="preload" as="image" imagesrcset>` لصورة LCP، وتأجيل تحميل JSON مواقع COD حتى تفاعل المستخدم مع النموذج، ثم إعادة القياس بنفس سكربت `e2e/waterfall.ts`.
- **قيود ملتزمة:** لا migration جديدة؛ لا لمس لمتجر `store-1` (checksum ثابت)؛ كل fixture مؤقت يُنشأ ويُحذف (`leftovers=0`).
- **ملاحظة Accessibility:** الفحص الآلي/بلوحة المفاتيح عبر `e2e/a11y-audit.ts` (Chromium حقيقي) — 12 مخالفة قبل الإصلاح → **0 مخالفات** بعده، 22/22 عنصرًا قابلًا للتركيز، مؤشر تركيز ظاهر، Enter/Space واختبار إرسال COD فارغ يعملان. اختبار جهاز/بشر حقيقي ما زال مؤجلًا ضمن بوابة ما قبل الإطلاق.
- **الـcommits (بالترتيب):** `533e09d` ترتيب الخطة · `e730d38` create-owner · `685e21d` waterfall baseline · `5c6b93b` حقن المنتج · `ff01f5c` تخطي publicConfig · `120c81c` تقليل JS · `f77dd0a` تقليل الخطوط · `dea46df` Accessibility · ثم commit تحديث سيناريو H وهذا التقرير.

### 8.3 — الصفحات القانونية وبيانات المتجر (مكتملة، بلا migration)
- **القرار المعماري للتخزين (بلا migration):** بيانات الاتصال والصفحات القانونية تُحفظ داخل عمود `stores.aiStyleConfig` الموجود أصلًا كـJSON تحت المفتاح `storePublicSettings` (قراءة/كتابة عبر `server/storePublicSettings.ts`)، مع الحفاظ على أي مفاتيح أخرى في نفس العمود؛ لا جدول/عمود جديد ولا SQL مطلوب.
- **المشترك:** `shared/storefront/storePublicSettings.ts` (أنواع، تطبيع/تقصير/حدود، مسارات `/store/privacy|terms|returns`، نصوص افتراضية عربية عند ترك الحقل فارغًا، فحص `legalPageFromPath`).
- **الخادم:**
  - `server/storefrontPublicSettingsHtml.ts`: حقن `<script id="sf-store-public" type="application/json">` (JSON مُهرَّب بـ`\u003c...`) لصفحات المتجر العامة فقط ومع متجر محدد؛ لا حقن للوحة/المسارات الخاصة.
  - `server/_core/vite.ts`: الحقن في dev وproduction بعد boot المنتج.
  - `server/routers/storefront.ts`: `storefront.publicSettings` عام ومحصور بـ`ctx.store` (null بلا متجر).
  - `server/routers/stores.ts`: `stores.getPublicSettings` (محمي) و`stores.updatePublicSettings` (محمي + تحقق ملكية المتجر + تحقق بريد + إبطال كاش `publicConfig`).
  - SEO/ثيم: تصنيف `public-legal` + `buildLegalSeo` (عنوان/وصف/canonical/robots/JSON-LD) + مسارات القانونية ضمن حقن ثيم المتجر.
- **العميل:**
  - مسارات `/store/privacy` و`/store/terms` و`/store/returns` عبر `LegalPage` (ثيم المتجر، محتوى قابل للتعديل/افتراضي، معلومات اتصال، RC/NIF فقط عند تعميرها، روابط متبادلة).
  - `StorePublicSettingsProvider` + `useStorePublicSettings`: يقرأ الحمولة المحقونة أولًا (بلا طلب شبكة)، ويسقط إلى `storefront.publicSettings` عند غيابها.
  - روابط الصفحات القانونية في تذييل القوالب الأربعة (`FooterHelp`/`FooterInlineLinks`) + تذييل صفحة المنتج + تحت نموذج COD، وعرض الهاتف/البريد/العنوان/RC/NIF الاختيارية فقط إذا عُمرت.
  - `/settings`: قسم جديد «المتجر والقانونية» لتعديل حقول الاتصال وRC/NIF ونصوص الخصوصية/الشروط/الإرجاع وحفظها.
- **الأمان/العزل:** React يعرض النصوص كنص عادي (بلا HTML)، الحمولة تُهرَّب من `</script>`/HTML، القراءة عامة لمتجر الطلب فقط، والتعديل محصور بمالك المتجر النشط.
- **اختبارات جديدة:** `server/storePublicSettings.test.ts` (3)، `server/storefrontPublicSettingsHtml.test.ts` (3)، `server/routers/stores.publicSettings.test.ts` (4)، `server/routers/storefront.publicSettings.test.ts` (2)، `client/src/pages/LegalPage.ui.test.tsx` (2)، `client/src/storefront/StorePublicSettingsContext.ui.test.tsx` (3)، إضافات لـ`Settings.ui.test.tsx` و`ProductLanding.ui.test.tsx` و`DirectCodOrderForm.ui.test.tsx` و`FooterExtras.ui.test.tsx` وSEO/theme tests.
- **E2E:** سيناريو جديد `N-legal-pages-store-info` (تعديل الإعدادات في قاعدة المتجر المؤقت، ظهور الروابط في التذييل ونموذج COD، صفحة الخصوصية بمحتواها المخصص ومعلومات الاتصال/RC/NIF وcanonical، ثم إفراغ الحقول والتحقق من إخفاء الاختياري واستخدام النص الافتراضي). كما حُدَّث سيناريو C وG لتركيز حقل الاسم قبل انتظار قائمة الولايات (نتيجة تأجيل JSON في 8.2ب-1).
- **القيود:** لا migration جديدة؛ `store-1` لم يُلمس (checksum `f0d44fab77f2` ثابت في كل تشغيلات القياس والـe2e).

### 8.3.2 — التحقق النهائي (2026-12-26)
- `pnpm check` ✅
- `pnpm test` ✅ — **159 ملفًا ناجحًا + 4 متخطاة** (163)؛ **991 اختبارًا ناجحًا + 5 متخطاة** (996).
- `pnpm e2e` ✅ — **15/15 PASS** (artifacts: `e2e-artifacts/20261226080455-yd12`) بما فيها `N-legal-pages-store-info`؛ `cleanup stores=18 leftovers=0 store1Unchanged=true`؛ checksum `store-1` `f0d44fab77f2` قبل/بعد.
- **ملخص 8.2ب (قياس Waterfall):**
  - تأجيل JSON الولايات/البلديات: A/B بنفس السكربت والجهاز — LCP وسيط **6,024ms → 5,736ms (−4.8%)**، إجمالي البايتات **909,965B → 549,496B (−39.6%)**، JSON عند التحميل الأول 360,316B → 0B، الطلبات 24 → 22.
  - preload صورة LCP من الخادم: LCP وسيط **5,736ms → 5,660ms (−1.3%)**، نهاية تحميل صورة LCP **5,706ms → 3,202ms**، إجمالي 549,496B → 508,429B، 22 → 21 طلبًا. (الجهاز كان تحت حمل خارجي متفاوت؛ الأرقام A/B أُخذت متتاليًا بنفس الطريقة، وLCP تحت 3s ما زال غير محقق — الخيار التالي المقترح SSR/SSG + preload + تأجيل JSON بلا تنفيذ).
- **الـcommits الجديدة:** `29fcdbf` تأجيل JSON الولايات (8.2ب-1) · `0f1c4c5` preload صورة LCP (8.2ب-2) · `01e5cbd` الصفحات القانونية وبيانات المتجر (8.3).

### 8.2ب-1 — تأجيل تحميل JSON الولايات والبلديات حتى التفاعل مع نموذج COD (مقبولة)
- `client/src/components/DirectCodOrderForm.tsx`: `locationsRequested` يبدأ `false`؛ لا يُجلب `algeria_cities…json` إلا عند أول تفاعل مع قسم النموذج (`onPointerDownCapture`/`onFocusCapture`/`onFocus`/`onPointerDown` على حقل الولاية). اختيار الولاية يبقى مفعّلًا مع خيار «جارٍ تحميل الولايات...» و`aria-busy`؛ ملف المكاتب (`ecotrack_bureaux`) لا يُجلب إلا بعد طلب الولايات + اختيار «إلى المكتب». زر التأكيد لم يعد معطلًا بانتظار الولايات (التحقق الأصلي `required` يتولى التوجيه).
- اختبارات: `DirectCodOrderForm.ui.test.tsx` (اختبار جديد: لا fetch قبل التفاعل ثم fetch عند focus ثم bureaux عند اختيار المكتب) + تحديث `ProductLanding.ui.test.tsx`.
- قياس عادل A/B بنفس السكربت والجهاز (5 تشغيلات ووسيط، Slow 4G + CPU×4، 390×844، كاش بارد):
  - قبل (جلب فوري): **LCP 6,024ms** (6,520 · 6,956 · 6,024 · 5,496 · 5,140)؛ JSON 360,316B في طلبين؛ إجمالي 909,965B؛ 24 طلبًا؛ نهاية الصورة 5,954ms.
  - بعد (تأجيل): **LCP 5,736ms** (7,692 · 5,736 · 4,812 · 5,760 · 5,468) → **−288ms (−4.8%)**؛ JSON **0B** عند التحميل الأول; إجمالي **549,496B (−39.6%)**؛ 22 طلبًا؛ نهاية الصورة 5,706ms؛ JS 201,406B؛ الخطوط 32,768B؛ TTFB 501ms.
- ملاحظة: الجهاز كان تحت حمل خارجي متفاوت أثناء القياس؛ أُجري A/B متتاليًا بنفس الظروف، والتحسّن واضح أيضًا في البايتات/الطلبات. `store-1` checksum بلا تغيير، cleanup leftovers `{}`.
- القرار: **إبقاء التجربة**. النتائج الخام: `e2e-artifacts/waterfall/ab-old-eager-locations.json` و`ab-new-defer-locations.json`.

### 8.2ب-2 — إعادة تجربة preload لصورة LCP من الخادم (مقبولة)
- `shared/media/responsiveImage.ts` (جديد): نقل `buildResponsiveSrcSet` لمصدر مشترك بين العميل والخادم (نفس `planImageWidths`).
- `client/src/components/ResponsiveImage.tsx`: يستورد/يعيد تصدير الدالة المشتركة (لا تغيير سلوك).
- `server/storefrontBootHtml.ts`: إضافة `injectProductImagePreloadHtml` + `applyProductBootToHtml` يحقن `<link id="sf-lcp-preload" rel="preload" as="image" href imagesrcset imagesizes="(max-width: 1024px) 100vw, 560px">` في `<head>` لأول صورة منتج (نفس بيانات الـboot المحصورة بالمتجر): تحقق من رابط الصورة الآمن (رفض `"`/مسافات/`javascript:`/`//`)، تهريب HTML، idempotent، ويتجاهل بلا صورة.
- اختبارات: `server/storefrontBootHtml.test.ts` (7؛ أُضيف preload/srcset/sizes + رفض الروابط الخطرة + idempotence) + `ResponsiveImage.ui.test.tsx`.
- القياس (نفس الظروف، 5 تشغيلات ووسيط):
  - قبل (بعد 8.2ب-1): LCP 5,736ms؛ نهاية صورة LCP 5,706ms؛ 273,592B صور في طلبين؛ 549,496B إجماليًا؛ 22 طلبًا.
  - بعد preload: **LCP 5,660ms** (7,236 · 5,508 · 5,660 · 5,268 · 6,036) → **−76ms (−1.3%)**؛ **نهاية تحميل صورة LCP 3,202ms (قبل ~5,706ms)**؛ صور 232,442B في طلب واحد؛ إجمالي 508,429B؛ 21 طلبًا؛ JS 201,399B؛ الخطوط 32,768B؛ TTFB 585ms؛ CLS 0.
- ملاحظة: بعد preload صار LCP مساويًا لوقت أول رسم (FCP 5,660ms) تقريبًا لأن الصورة جاهزة قبل رسم React تحت CPU×4؛ التحسّن الأساسي هو بدء تحميل صورة LCP مع HTML بدل انتظار تنفيذ JS. الجهاز ما زال تحت حمل متفاوت؛ القرار حسب تحسّن LCP + نهاية الصورة. `store-1` checksum بلا تغيير.
- القرار: **إبقاء التجربة**. النتيجة الخام: `e2e-artifacts/waterfall/exp-8-2b-2-lcp-preload.json`.

### 8.1.1 — إغلاق التسجيل العام + إصلاح ربط كلمة السر
- commit `5807caa`
- `server/_core/authPolicy.ts` (جديد): `isPublicRegistrationEnabled` (غير مضبوط = مغلق في production فقط)، `isGoogleLoginAvailable` (مغلق افتراضيًا).
- `server/routers/auth.ts`: إجراء `auth.config` + رفض `register` عند وجود بريد مسبقًا **دون** ربط كلمة سر (منع استحواذ الحساب).
- `server/googleAuth.ts`: بوابة `/api/google/auth/*` عبر `isGoogleLoginAvailable`.
- `client/src/pages/Login.tsx`: إخفاء زر «حساب جديد» وزر Google حسب الحالة.
- اختبارات: `authPolicy.test.ts`، `auth.register.test.ts`، `Login.ui.test.tsx`.

### 8.1.2 — حد محاولات تسجيل الدخول
- commit `cd35586`
- `server/_core/loginRateLimit.ts` (جديد): 10 محاولات/15د لكل (IP+email) و50/15د لكل IP، مع تصفير العدّاد بعد نجاح الدخول.
- `server/_core/rateLimit.ts`: `resetRateLimit`.
- `auth.login`: 429 برسالة عربية عند التجاوز.
- اختبارات: `loginRateLimit.test.ts`، `auth.loginRateLimit.test.ts`.

### 8.1.3 — تغيير كلمة السر + إبطال الجلسات + سكربت إعادة تعيين
- commit `bbaed53`
- `server/_core/auth.ts`: claim `pwv` مشتق من `passwordHash` في JWT الجلسة + التحقق منه في كل طلب → إبطال الجلسات القديمة **بلا migration**.
- `auth.changePassword` (الإعدادات) + نموذج تغيير كلمة السر في `Settings.tsx`.
- `scripts/reset-password.ts`: dry-run افتراضي + `--apply` + توليد كلمة مؤقتة مرة واحدة.
- `server/passwordReset.ts`: دوال نقية قابلة للاختبار.
- اختبارات: `auth.sessionVersion.test.ts`، `auth.changePassword.test.ts`، `passwordReset.test.ts`، `passwordResetScript.contract.test.ts`، `Settings.ui.test.tsx`.

### 8.1.4 — مفتاح إيقاف AI + إخفاء apiKey + إيقاف مسار Manus SDK
- commit `36f46e0` (+ `f37aea4` لإخفاء أزرار AI في LandingPreview)
- `AI_FEATURES_ENABLED` (افتراضي مغلق/fail-closed) + `assertAiEnabled` مركزي في `invokeLLM`/`generateImage`/`listLLMModels`/`listImageModels` + حراس على إجراءات AI في tRPC.
- حقن `<meta name="app-ai-features">` من السيرفر (dev + prod) + `isAiUiEnabled()` لإخفاء واجهات AI (قائمة، شات، أزرار توليد، مسارات AI، FunnelAbTesting، TemplateAi، MediaBuying، AiAnalytics…).
- `sharkCod.aiSettings`/`saveAiSettings` يرجّعان `toPublicAiSettings` (بدون apiKey أبدًا).
- إزالة `sdk.authenticateRequest` من السياق وكل المسارات؛ الجلسة فقط `session`؛ جدولة محلية بسر `CRON_SECRET`؛ حذف `sdk.ts`/`oauth.ts`/`manusTypes.ts`/`ManusDialog.tsx`/`Map.tsx`/`const.ts`؛ إزالة `VITE_FRONTEND_FORGE_API_KEY`.
- اختبارات: `aiFeatures.test.ts`، `aiKillSwitch.test.ts`، `sharkCod.aiSettings.test.ts`، `aiSettingsPublic.test.ts`، `runtimeFlagsHtml.test.ts`، `cronAuth.test.ts`، `manusRemoval.contract.test.ts` + اختبارات واجهة (`AiFeatureGate`، `FloatingChatbot`، `Funnels`، `DashboardSidebarNav`).

### 8.1.5 — تعديل اسم المتجر + حذف مفاتيح الإشعارات الوهمية
- commit `d6f43ce`
- `stores.updateName` (محصور بمالك المتجر النشط) + `invalidatePublicConfig` بعد التعديل.
- `Settings.tsx`: حقل «اسم المتجر» + حفظ، واستبدال مفاتيح `Switch defaultChecked` غير المحفوظة بحالة حقيقية تُدار من Connecteurs.
- اختبارات: `stores.updateName.test.ts`، `Settings.ui.test.tsx`.

### 8.1.6 — التحقق النهائي
- `pnpm check` ✅
- `pnpm test` ✅ (148 ملفًا، 941 اختبارًا ناجحًا)
- `pnpm e2e` ✅ (14/14)
- وسم `phase-8.1`

## ملاحظات تشغيلية

- **البريد مؤجل**: لا يوجد «نسيت كلمة المرور» ولا إرسال بريد؛ إعادة التعيين عبر `scripts/reset-password.ts`.
- **الإطلاق يتطلب** في `.env`: `ALLOW_PUBLIC_REGISTRATION=false`، `GOOGLE_LOGIN_ENABLED=false`، `AI_FEATURES_ENABLED=false`، و`CRON_SECRET` (≥16 حرفًا) إذا استُخدمت `/api/scheduled/*` محليًا.
- **لا migration** في 8.1؛ كل التغييرات تشغيلية/كودية.

### 8.4.0 — نقل storePublicSettings إلى عمود مخصص (migration مولّدة بانتظار الموافقة) + تصحيح قائمة الأعمدة الميتة
- **migration مولّدة وغير مطبقة:** `drizzle/0070_store_public_settings.sql` (+ `drizzle/meta/0070_snapshot.json` + `_journal.json`): `ALTER TABLE stores ADD storePublicSettings text` ثم نسخ `aiStyleConfig.$.storePublicSettings` إلى العمود الجديد ثم إزالة المفتاح القديم مع الحفاظ على المفاتيح الأخرى. SQL الكامل + استعلامات الفحص + ترتيب التراجع في `docs/migrations/phase-8.4-store-public-settings.md`.
- **فحص قاعدة التطوير (قراءة فقط):** `stores_total=21 · legacy_nonnull=0 · rows_to_copy=0` (TiDB `8.0.11-TiDB-v8.5.3-serverless` / `abdou_store_dev`).
- **الكود:** `drizzle/schema.ts` أضاف العمود؛ `server/storePublicSettings.ts` يقرأ العمود الجديد مع fallback مؤقت للقراءة من `aiStyleConfig` ويكتب فقط في `storePublicSettings`؛ تحديث `server/routers/stores.ts` و`server/routers/storefront.ts` و`server/storefrontPublicSettingsHtml.ts`؛ تحديث `e2e/scenarios.ts` (سيناريو N) و`e2e/db.ts` (checksum يشمل العمود الجديد).
- **قائمة الأعمدة الميتة:** صُحّحت في `docs/phase7-progress.md` و`docs/pre-launch-checklist.md`: `templateId` ميت قديم؛ `aiStyleConfig` لم يكن ميتاً (استُخدم في 8.3) ويعود ميتاً بعد تطبيق هجرة 8.4 فقط، ولا يُحذف أي عمود الآن.
- **اختبارات:** تحديث/إضافة `server/storePublicSettings.test.ts` (4)، `server/routers/stores.publicSettings.test.ts` (5)، `server/routers/storefront.publicSettings.test.ts` (3)، `server/storefrontPublicSettingsHtml.test.ts` (4)، وعقد `server/storePublicSettingsMigration.contract.test.ts` (3) — كلها ناجحة.
- **لم يُطبَّق أي migration**؛ التطبيق بانتظار موافقة المالك الصريحة.

### 8.4.1 — توافق MySQL 8 (تصحيح الهجرات + سكربت bootstrap) — التحقق الحي متوقف على تثبيت MySQL 8
- **اكتشاف عدم توافق:** الهجرتان القديمتان `0055_omniscient_agent_brand.sql` و`0056_lame_maria_hill.sql` كانتا تستخدمان `ADD COLUMN IF NOT EXISTS` (صيغة MariaDB غير مدعومة في MySQL 8). أُزيلت العبارة من الهجرتين (تبقى `CREATE TABLE IF NOT EXISTS` وهي مدعومة في MySQL 8). الهجرات الأخرى فُحصت آلياً: لا `IF EXISTS` على الأعمدة/الفهارس ولا BOM.
- **سكربت bootstrap:** `scripts/bootstrap-db.mjs` — `--scan-only` يفحص توافق MySQL 8 دون اتصال؛ بدون `--scan-only` يتحقق من إصدار الخادم (MySQL 8.0.13+، ويرفض MariaDB)، يضبط `SET NAMES utf8mb4`، ويشغّل كل الهجرات عبر `drizzle-orm/mysql2/migrator` (نفس جدول `__drizzle_migrations`)؛ مع `--create-database` و`MYSQL_ADMIN_URL` ينشئ قاعدة `utf8mb4` أولاً. أُضيف `pnpm db:bootstrap` و`pnpm db:migrate`.
- **اختبارات:** `server/mysql8Compatibility.contract.test.ts` (3) — فحص كل ملفات `drizzle/*.sql` + تشغيل `--scan-only` فعلياً.
- **الحالة على MySQL 8 فارغ:** **لم يُشغَّل بعد** — لا يوجد MySQL مثبت على جهاز التنفيذ (لا خدمة/منفذ 3306/Docker/WSL). لذلك لم تُشغَّل `pnpm test`/`pnpm e2e`/السكربتات الحية على قاعدة MySQL 8 فارغة بعد. خطوات تثبيت MySQL 8 على Windows في التقرير النهائي؛ التوقف مطلوب قبل هذه الخطوة.

### 8.4.2 — ملفات نشر Linux: .env.example كامل + systemd + Caddy/nginx (HTTPS + TRUST_PROXY + حد الرفع) + cron
- `.env.example`: كامل ومصنّف (وقت التشغيل/النطاق، MySQL 8 `utf8mb4`، `TRUST_PROXY=1`، مفاتيح `JWT_SECRET`/`SECRETS_ENCRYPTION_KEY`/`MEDIA_SIGNING_KEY`، مفاتيح الإطلاق `ALLOW_PUBLIC_REGISTRATION=false`/`GOOGLE_LOGIN_ENABLED=false`/`AI_FEATURES_ENABLED=false`/`CRON_SECRET`، تخزين محلي بلا Forge، تكاملات اختيارية).
- `deploy/systemd/abdou-store.service`: مستخدم `abdou`، `EnvironmentFile=/etc/abdou-store/abdou-store.env`، `HOST=127.0.0.1`، `ReadWritePaths=/opt/abdou-store/file_storage`، تحصين systemd، إعادة تشغيل تلقائية.
- `deploy/Caddyfile.example` و`deploy/nginx.conf.example`: HTTPS على نطاق فرعي واحد (بلا wildcard)، `request_body max_size 150MB` / `client_max_body_size 150m`، ترويسات `X-Forwarded-*` مع `TRUST_PROXY=1`، HTTP→HTTPS.
- `deploy/cron/run-scheduled.sh` + `deploy/crontab.example`: استدعاء `/api/scheduled/forshipSync` و`/api/scheduled/metaAdsSync` بسر `CRON_SECRET` من ملف البيئة دون طباعته، وجدولة النسخ الاحتياطي الليلي.

### 8.4.3 — نسخ احتياطي خارج السيرفر للقاعدة وfile_storage + تمرين استرجاع (بلا مسارات Windows)
- **سكربتات Linux جاهزة:**
  - `deploy/backup/backup.sh`: قفل `flock`، إنشاء dump منطقي للقاعدة عبر `scripts/db-backup.mjs` مع manifest لعدد صفوف كل جدول، gzip، أرشفة `file_storage` إلى tar.gz مع manifest (عدد الملفات/البايتات)، `SHA256SUMS`، رفع بـ`rsync` عبر SSH إلى `BACKUP_REMOTE` (خارج السيرفر)، التحقق من checksums عن بعد، واحتفاظ محلي/بعيد (`BACKUP_RETENTION_DAYS`). لا يطبع أي سر.
  - `deploy/backup/restore-drill.sh`: يجلب النسخة من `BACKUP_REMOTE` عند `RESTORE_FROM_REMOTE=1` أو غياب النسخة المحلية، يتحقق من `SHA256SUMS`، يسترجع القاعدة في قاعدة scratch ثم يحذفها ويقارن عدّ الصفوف مع manifest، ويفك أرشيف `file_storage` ويقارن عدد الملفات/البايتات، ثم يطبع `RESTORE DRILL PASS`.
- **إزالة مسارات Windows من سكربتات النسخ/الاسترجاع:** `scripts/db-backup.mjs` (كان `C:/dev/abdou-store-main`؛ صار `process.cwd()`/مسار السكربت مع `--env-file`/`--out-dir`/`--name` + manifest)، `scripts/db-restore-check.mjs` (نفس الإصلاح + دعم `.sql.gz` + `--manifest` + `RESTORE_ADMIN_URL`/`MYSQL_ADMIN_URL`)، `scripts/db-restore-inplace.mjs` (نفس الإصلاح).
- **اختبارات:** `server/deployArtifacts.contract.test.ts` (5؛ يغطي `.env.example`، systemd، Caddy/nginx، cron، وخلو سكربتات النسخ/الاسترجاع من مسارات Windows) + `bash -n` للسكربتات و`node --check` لسكربتات Node — ناجحة.
- **ملاحظة:** تمرين الاسترجاع الفعلي على MySQL 8 لم يُشغَّل بعد (نفس مانع عدم توفر MySQL 8 محلياً)؛ السكربتات جاهزة للتشغيل حسب `docs/deploy.md`.

### 8.4.4 — دليل النشر `docs/deploy.md` خطوة بخطوة (من سيرفر فارغ إلى create-owner + فحص ما بعد النشر + التراجع)
- `docs/deploy.md` (بالعربية): المتطلبات، تثبيت Node/pnpm/MySQL 8، المستخدم والمجلدات، إنشاء القاعدة والمستخدم `utf8mb4`، جلب التطبيق والبناء، ملف `/etc/abdou-store/abdou-store.env` والمفاتيح، `bootstrap-db.mjs` على قاعدة فارغة، `create-owner` (dry-run ثم `--apply` بكلمة سر من env)، systemd، DNS على نطاق فرعي واحد + HTTPS عبر Caddy أو nginx مع حد رفع 150MB و`TRUST_PROXY=1`، cron، النسخ الاحتياطي خارج السيرفر وتمرين الاسترجاع (`restore-drill.sh` مع `RESTORE_FROM_REMOTE=1`)، فحص ما بعد النشر (HTTP/SEO/cookies/DB/file_storage)، والتراجع (تطبيق/هجرة 8.4/استرجاع كامل مع الحفاظ على المفاتيح).
- `deploy/backup.env.example` لملف إعداد النسخ (root 0600).
- تصحيح `deploy/cron/run-scheduled.sh` ليدعم `metaAdsSync <taskUid>` (الـendpoint يتطلب `taskUid`)، وتعديل `deploy/crontab.example` لتعليق metaAdsSync مع placeholder بدلاً من مهمة ستفشل بـ400.
- اختبار العقد `server/deployArtifacts.contract.test.ts` أصبح 6 اختبارات (يشمل تغطية `docs/deploy.md`).

### 8.4.5 — التحقق النهائي (Phase 8.4 — تجهيز بلا نشر)
- **`pnpm check` ✅** (tsc --noEmit).
- **`pnpm test` ✅** — **162 ملفًا ناجحًا + 4 متخطاة (166)**؛ **1008 اختبارات ناجحة + 5 متخطاة (1013)**.
- **`pnpm build` ✅** (vite + esbuild؛ `dist/index.js` 953.6kb).
- **`pnpm e2e` ❌ لم يُشغَّل** — يتطلب قاعدة MySQL 8 عليها كل الهجرات (بما فيها `0070_store_public_settings`) + تثبيت MySQL 8 محلياً (غير متوفر: لا خدمة/منفذ 3306/Docker/WSL). تشغيله على قاعدة التطوير الحالية سيفشل لأن العمود الجديد غير مطبق (الهجرة بانتظار الموافقة).
- **السكربتات الحية ❌ لم تُشغَّل على MySQL 8** لنفس السبب؛ خطوات التثبيت والتشغيل في `docs/mysql8-local-verification.md` (MySQL Installer أو ZIP محمول + إنشاء `abdou_store_dev` + `node scripts/bootstrap-db.mjs` ثم `pnpm test`/`pnpm e2e`/السكربتات الحية).
- **ممنوع/مؤجل:** تطبيق `0070_store_public_settings` على أي قاعدة قائمة (بما فيها `store-1`) بانتظار موافقة المالك الصريحة؛ تمرين الاسترجاع الفعلي لسكربتات النسخ الاحتياطي مؤجل لنفس مانع MySQL 8.
- **لم يُدفع إلى `origin`** (لم يُطلب)؛ الوسم `phase-8.4` محلي على آخر commit.

### 8.4.6 — مراجعة SQL 0070 وتحليل stores_total=21 (قراءة فقط)
- **SQL 0070 كاملًا (3 عبارات):** `ALTER TABLE stores ADD storePublicSettings text` (عمود nullable) ثم عبارتا `UPDATE`: نسخ `aiStyleConfig.$.storePublicSettings` إلى العمود الجديد، ثم إزالة المفتاح القديم من `aiStyleConfig` مع إبقاء المفاتيح الأخرى. لذلك فهو **ليس «ADD COLUMN فقط»**؛ شرط الموافقة المعلّق لم يتحقق، ولم تُطبَّق الهجرة ولم تؤخذ نسخة احتياطية ولم يُشغَّل e2e على قاعدة التطوير.
- **تحليل `stores_total=21` (SELECT فقط، بلا أي تعديل/حذف):**
  - 6 متاجر قائمة: `id=1` (0 منتج/0 طلب)، `store-1 id=30001` (10/37)، `id=90002` (1/0)، `id=180001` (0/0)، `id=240001` (0/0)، `id=240002` (0/0).
  - **15 متجر بقايا اختبار e2e** بتاريخ 2026-12-25: `id=1410001..1410015` بسلاجات `e2e-*` (a..m/tables) — مجموع المنتجات 18 والطلبات 8. **لم تُحذف أي بقايا؛ الحذف بانتظار موافقة المالك.**
- **التحقق على MySQL 8 متوقف** حتى يتم حسم الاستضافة (بقرار المالك).

### 8.4.7 — تطبيق 0070 على قاعدة التطوير + كنس بقايا e2e + قرار GCE/sslip.io
- **النسخة الاحتياطية:** `C:\dev\abdou-store-backups\phase8.4-20261226T220607Z\` — `db-before-0070.sql` (+ manifest: 64 جدولًا، 1317 صفًا، 21 متجرًا) + نسخة من ملفات e2e المتأثرة في `files-before-delete/` (58 ملفًا، 62.7MB).
- **تطبيق 0070 على قاعدة التطوير:** نُفِّذ `drizzle-kit migrate` بعد النسخة الاحتياطية؛ العمود `stores.storePublicSettings` أُنشئ (`text`, `IS_NULLABLE=YES`)، صفوف `__drizzle_migrations` 21→22، والإحصاء بعدها: `stores_total=21 · legacy_nonnull=0 · with_new=0`. المتاجر الستة لم تُمس.
- **حذف بقايا e2e المعتمدة:** المتاجر `1410001..1410015` فقط وبشرط `slug` يبدأ بـ`e2e-` (المالك `15780001` / `e2e-owner-20261225091634-a0wk`) مع مستخدمه وملفاته حُذفت عبر الكنس التلقائي في بداية e2e. النتيجة بعد e2e: المتاجر المتبقية 6 فقط (`1, 30001, 90002, 180001, 240001, 240002`)، المستخدمون 3، `e2e_stores=0 · e2e_users=0`، و`store-1` كما هو (10 منتجات / 37 طلبًا / 41 نسخة منشورة). ملفات e2e المتأثرة (`storefront/1410003,1410004,1410011` و`products/15780001` و`digital-products/15780001`) أزيلت ولها نسخة في `files-before-delete`.
- **سبب بقاء البقايا رغم `leftovers=0`:** تشغيل e2e بتاريخ 2026-12-25 `20261225091634-a0wk` أنشأ المتاجر 1410001..1410015 ثم انقطع قبل `cleanup` (مجلد الآثار بلا `results.json` ولا cleanup). كل تشغيل جديد ينشئ مالكًا بمعرّف جديد `e2e-owner-<RUN_ID>`، وكان `cleanupE2eData` يحذف `WHERE ownerId = owner.id` فقط و`verifyCleanup` يعدّ فقط `storeIds` الخاصة بالتشغيل الحالي، لذلك بقايا التشغيل القديم لم تظهر في `leftovers`.
- **إصلاح e2e:** `sweepStaleE2eData` في `e2e/db.ts` يُستدعى في `e2e/run.ts` **قبل** إنشاء مالك التشغيل الحالي: يمسح المستخدمين `openId LIKE 'e2e-%'` ومتاجرهم التي `slug` يبدأ بـ`e2e-` فقط (مع رفض العمل إن وُجد `store-1` أو متجر غير e2e للمالك)، ويحذف ملفاتهم ومجلدات `file_storage/e2e-probe-*`. وأُضيف `countStaleE2eLeftovers` لفحص أي بقايا e2e عالمية بعد التنظيف وإضافتها إلى `leftovers`.
- **التحقق:** `pnpm check` ✅؛ `pnpm test` ✅ (163 ملفًا ناجحًا + 4 متخطاة، 1011 اختبارًا ناجحًا + 5 متخطاة)؛ `pnpm e2e` ✅ (15/15 سيناريو، `cleanup=true`، `leftovers=0`، `store1Unchanged=true`؛ الكنس أزال `owners=1 stores=15 ids=1410001..1410015`)؛ `pnpm build` ✅.
- **قرار الاستضافة:** VM على Google Compute Engine (تجربة مجانية) + IP خارجي ثابت + Firewall 80/443 فقط + MySQL 8 على نفس الـVM + نطاق مؤقت sslip.io (`<slug>.<IP_DASHED>.sslip.io`). حُدّث `docs/deploy.md` خطوة بخطوة من إنشاء الـVM إلى `create-owner` وفحص ما بعد النشر والتراجع، مع قسم للتحقق على MySQL 8 على الـVM عبر قاعدة `abdou_store_dev` قبل إنشاء قاعدة الإنتاج. توقف التحقق المحلي على Windows (`docs/mysql8-local-verification.md`) واستُبدل بالتحقق على الـVM.

### 8.6 — إعادة تشغيل الـAI بلا Manus (طبقة مزودين + برومبتات + حدود + مقارنة)

#### جرد ميزات AI قبل التغيير (واجهة + API)

| الميزة | API / الواجهة | ما تدير | النموذج/المسار السابق | الحالة |
|---|---|---|---|---|
| شات الزبون العام | `chatbot.buyer` (public) · `FloatingChatbot` في صفحة المنتج/السلة | أسئلة الزبون، اختيار المنتج، التفاوض عند تفعيله | `invokeLLM` بواسطة Forge/Manus (و`gpt-5-mini` مثبت) | معطّل بمفتاح AI؛ لا يعمل بلا Forge/مفتاح |
| شات المالك | `chatbot.owner` (protected) · `FloatingChatbot` في `DashboardLayout` | مساعدة المالك في المنتجات/الطلبات/الربحية | `gpt-5-mini` عبر Forge/Manus | معطّل بمفتاح AI |
| مستشار الإعلانات | `mediaBuying.ask` / `mediaBuying.preview` · `MediaBuying.tsx` | استشارة Meta Ads + مسودة حملة قابلة للمراجعة | `gpt-5-mini` | معطّل بمفتاح AI |
| تحليل الربحية | `profitability.analyzeCampaigns` · `Profitability.tsx` | تحليل الحملات الرابحة/الخاسرة من أرقام حقيقية | `gpt-5-mini` | معطّل بمفتاح AI |
| توليد القوالب/الهوية | `templates.generate` · `TemplateAi.tsx`، `stores.generateFromPrompt` · `StoreCreate.tsx`، `stores.generateAiTemplate` (API بلا واجهة) | قالب/ألوان/خط/اسم متجر | `invokeLLM` بلا نموذج صريح (Forge) | معطّل بمفتاح AI |
| مولد صفحات الهبوط (نصوص) | `landings.createAiDraft` · `FunnelAiSetup.tsx` | مسودة AIDA + microCommitment + visualBrief من منتج حقيقي | `gemini-3-flash-preview` عبر Forge | معطّل بمفتاح AI |
| توليد صور المشاهد | `landings.createAiDraft` / `regenerateScenes` · `LandingPreview.tsx` | صور مشاهد الأقسام من صورة المنتج | Forge ImageService (`MODEL_GPT_IMAGE_2`) | معطّل بمفتاح AI |
| Shark COD / CRO | `sharkCod.generateRecommendations` · `Connecteurs.tsx`، `generateProductRecommendations`/`generateWilayaRecommendations`/`generateCroAudit` · `AiAnalytics.tsx` | توصيات تحويل، تحليل ولايات، فحص CRO | `invokeLLM` بمفتاح المتجر المحفوظ/Forge (والافتراضي `gpt-5-mini`) | معطّل بمفتاح AI؛ المفاتيح المحفوظة لا تُرجَع للواجهة |
| اختبار A/B | `abTesting.generate` · `FunnelAbTesting.tsx` | توليد متغيرات صفحات هبوط بزوايا مختلفة | `gemini-3-flash-preview` افتراضيًا مع `AI_API_*`/مفتاح المتجر/Forge | معطّل بمفتاح AI |

#### طبقة المزودين (بلا Manus، بلا migration)
- `server/_core/ai/features.ts`: سجل 9 ميزات بمفاتيح بيئة مستقلة `<FEATURE>_ENABLED/PROVIDER/MODEL/API_KEY/RATE_LIMIT/MONTHLY_CAP`، fail-closed لكل ميزة + `AI_FEATURES_ENABLED` كقاطع رئيسي. المزودون: `google` (Google Gemini مباشرة) و`openai`/`anthropic`/`deepseek` كمزود ثانٍ للمهام الخفيفة، والتبديل عبر البيئة فقط. `GEMINI_API_KEY` (ومفاتيح بقية المزودين) تُقرأ على السيرفر فقط؛ `<FEATURE>_API_KEY` اختياري وإلا يُستعمل مفتاح المزود. لا يُرسل أي مفتاح للواجهة ولا يُطبع في السجلات (وتُحجب قيمة المفتاح من نصوص أخطاء المزود).
- `server/_core/ai/providers.ts`: نداءات REST مباشرة:
  - Google: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` بترويسة `x-goog-api-key` (المفتاح ليس في الرابط)، مع `systemInstruction` و`responseJsonSchema` والصور كـ`inlineData` (تُقرأ الصور المحلية من `file_storage` على السيرفر).
  - OpenAI/DeepSeek: `/chat/completions` متوافق OpenAI؛ Anthropic: `/v1/messages`.
  - الصور: `responseModalities: ["TEXT","IMAGE"]` على نموذج صور Google.
- النماذج الافتراضية (تحقق من الوثائق الرسمية بتاريخ 2026-12-27):
  - `gemini-3.8-flash` للـlanding والإعلانات وتوليد القوالب (`$0.75/$3.75` لكل مليون توكن حتى 2026-12-31 ثم `$1.50/$7.50` من 2027-01-01 — ai.google.dev/gemini-api/docs/pricing).
  - `gemini-3.5-flash-lite` للباقي (`$0.30/$2.50` — نفس المصدر).
  - `gemini-3.1-flash-lite-image` للصور (`$0.25` إدخال و`$30` مخرج صور ≈ `$0.0336` لكل صورة 1K — نفس المصدر).
  - مزودون بدلاء (تحقق): `claude-haiku-5-5` (من `$0.10/$0.50` — platform.claude.com/docs/en/models/overview)، `gpt-6-luna` (`$0.10/$0.50` — platform.openai.com/docs/models)، `deepseek-flash` = DeepSeek-V4.1-Flash-1214 (`$0.30/$1.20` peak، نصفها off-peak — api-docs.deepseek.com/quick_start/pricing).
- `server/_core/llm.ts` و`server/_core/imageGeneration.ts`: أُعيد كتابتهما على الطبقة الجديدة؛ أُزيل مسار `forge.manus.im` و`gpt-5-mini`/`gemini-3-flash-preview` من مسار AI، وأُزيلت حقول `ENV.aiApi*` القديمة. كل مواضع الاستدعاء تمرر `feature` (مع `scopeKey` لعنوان IP في الشات العام).
- `server/routers/sharkCod.ts` و`abTesting.ts`: أُزيل تمرير مفتاح المتجر/الـForge إلى التوليد؛ التوليد يعتمد حصريًا على مفاتيح البيئة على السيرفر.
- الحدود (`server/_core/ai/limits.ts`): حد طلبات لكل ميزة لكل 15 دقيقة (الشات العام 20/15د لكل IP افتراضيًا) + سقف شهري (الشات العام 1500 افتراضيًا) قابلين للضبط عبر `<FEATURE>_RATE_LIMIT` و`<FEATURE>_MONTHLY_CAP`. السقف يُسجَّل بعد نجاح نداء المزود فقط في `file_storage/ai-usage.json` (قابل للتغيير عبر `AI_USAGE_FILE`)؛ العدّاد الشهري ملفي بسيط لعملية واحدة، وحد الطلبات in-process (قيود معروفة أدناه).

#### البرومبتات القابلة للتعديل بلا كود
- `prompts/darija-dz.md` (الدارجة الجزائرية + قاعدة الحقيقة الصارمة) و`prompts/landing-page.md` (AIDA وصفحات الهبوط + قاعدة الحقيقة الصارمة: **ممنوع اختراع أسعار أو تقييمات أو مخزون أو ضمانات غير موجودة في بيانات المنتج**).
- `server/_core/ai/prompts.ts` يحمّل الملفات من `prompts/` عند كل تغيير mtime ويحقنها ضمن تعليمات النظام (`systemPromptForFeature`) في: الشات (المالك/الزبون)، Shark COD/CRO، مولد الـlanding، A/B. لا حاجة لتعديل كود عند تعديل النصوص.
- سكربت المقارنة `scripts/ai-model-compare.ts` يستعمل نفس الدليلين.

#### سكربتات جديدة
- `pnpm ai:status` (`scripts/ai-status.ts`): يعرض لكل ميزة المزود والنموذج وهل المفتاح موجود ومصدره (مفتاح الميزة/المزود) والحدود والاستعمال الشهري — **بدون طباعة المفتاح**؛ يدعم `--json`.
- `pnpm ai:compare` (`scripts/ai-model-compare.ts`): 10 رسائل دارجة واقعية (أسئلة زبون + تأكيد طلب) ببيانات وهمية، يجرب فقط المزودين المضبوطين (Claude Haiku 5.5 · GPT-6 Luna · DeepSeek V4.1 Flash · Gemini 3.5 Flash-Lite)، ويكتب الردود والتكلفة التقديرية في `docs/ai-model-comparison.md`.
- `pnpm ai:landing-sample` (`scripts/ai-landing-sample.ts`): يشغّل مولد الـlanding على منتج حقيقي من المتجر (افتراضي `--store 30001`) بالدارجة ويكتب العينة والتكلفة التقديرية في `docs/ai-landing-sample.md` (نصوص فقط دون صور).

#### نتيجة التشغيل الفعلي (المفتاح)
- **لا يوجد `GEMINI_API_KEY` في `.env`** (ولا مفاتيح `OPENAI/ANTHROPIC/DEEPSEEK`). وُجد متغير بيئة عابر `GEMINI_API_KEY` بطول 14 حرفًا في جلسة الشل لكنه **غير صالح**؛ جرّب `pnpm ai:landing-sample --store 30001 --length short` (مع `AI_FEATURES_ENABLED=true` و`LANDING_AI_ENABLED=true`) على منتج حقيقي في `store-1` (id `270001` — صورته المحلية موجودة؛ المنتج `30001` صورته ناقصة على القرص) فردّ Google: `400 API_KEY_INVALID`. لذلك **لم تُنتَج عينة حقيقية ولم تُقس تكلفة فعلية** — التقدير النظري لنصوص `gemini-3.8-flash` (short 4 أقسام) هو تقريبًا `$0.007–$0.012`، وللصور `gemini-3.1-flash-lite-image` ≈ `$0.0336 × عدد المشاهد` (4 مشاهد ≈ `$0.134`) منفصلة.
- `pnpm ai:compare` شُغّل بلا مفاتيح فكتب `docs/ai-model-comparison.md` يذكر أن المزودين الأربعة متخطَّون وطريقة إضافتها. **لا يوجد اختيار نهائي للنموذج الخفيف قبل تشغيل المقارنة بمفاتيح صالحة وقراءة الردود.**
- **أين يُضاف المفتاح:** `GEMINI_API_KEY=<المفتاح>` في `/etc/abdou-store/abdou-store.env` على السيرفر (أو `.env` محليًا)، ثم `AI_FEATURES_ENABLED=true` و`LANDING_AI_ENABLED=true` (وللصور `LANDING_IMAGE_ENABLED=true`). لا يوضع أي مفتاح في `VITE_*`. تنبيه: متغير شل بنفس الاسم يتقدّم على `.env` في `dotenv`، لذا أزل/صحّح `GEMINI_API_KEY` في بيئة الشل عند الاختبار المحلي.
- `.env.example`: كتلة AI جديدة بالعربية فوق كل ميزة تشرح وظيفتها + كل المتغيرات، وأُزيلت `AI_API_URL/AI_API_KEY/AI_API_MODEL` القديمة.

#### الاختبارات والتحقق
- اختبارات جديدة: `server/_core/ai/features.test.ts` (6)، `limits.test.ts` (3)، `prompts.test.ts` (4)، `providers.test.ts` (7)، `server/_core/llm.test.ts` (5)، `server/aiProviderArchitecture.contract.test.ts` (4)، وتحديث `server/_core/imageGeneration.test.ts` (4). تتغطى: fail-closed لكل ميزة، تبديل المزود/النموذج/المفتاح عبر البيئة، عدم تسريب المفتاح في الأخطاء/الحالة/عميل الواجهة، حقن البرومبتات، حد الطلبات لكل IP، السقف الشهري وتصفيته الشهر التالي، ومخططات REST لكل مزود والصور.
- `pnpm check` ✅.
- `pnpm test` ✅ — **169 ملفًا ناجحًا + 4 متخطاة (173)**؛ **1041 اختبارًا ناجحًا + 5 متخطاة (1046)**.
- `pnpm e2e` ✅ — **15/15 PASS** (artifacts: `e2e-artifacts/20261227155336-puay`)؛ `cleanup=true leftovers=0 store1Unchanged=true`؛ `store-1` checksum `7a81fc9a299a` قبل/بعد.
- **بلا migration** — لا تغيير على المخطط.
- **قيود معروفة:** حد الطلبات in-process (ليس موزعًا)؛ عدّاد السقف الشهري ملفي لعملية واحدة (يتطلب عملية واحدة أو تخزينًا مشتركًا عند التوسع)؛ التوليد الصوري المباشر عبر Google فقط حاليًا؛ مفاتيح المتجر المحفوظة سابقًا في `ai_settings` لم تعد مستعملة في التوليد (تبقى محفوظة وغير مُرجعة للواجهة).
- **التالي:** إضافة `GEMINI_API_KEY` صالح في `.env` وتشغيل `pnpm ai:compare` و`pnpm ai:landing-sample`، ثم قراءة الردود واعتماد النموذج الخفيف/الثقيل.

#### 8.6.1 — تشغيل بالمفتاح الجديد + نقل `ai-usage.json` خارج `file_storage` (2026-12-27)
- **الحالة بعد إضافة `GEMINI_API_KEY` (53 حرفًا، بادئة `AQ.A`):** `pnpm ai:status`: `AI_FEATURES_ENABLED=true`؛ `landing_ai` و`landing_image` فقط `ready=yes` (مفعّلتان)، وبقية الميزات `ready=no` (مطفأة بمفتاحها الخاص) مع `key=present (provider · GEMINI_API_KEY)` للجميع، بلا طباعة المفتاح.
- **نقل عدّاد الاستعمال:** المسار الافتراضي صار `.ai-usage/ai-usage.json` (خارج `file_storage` حتى لا يُقدَّم عبر `/manus-storage`؛ ما زال قابلاً للتغيير بـ`AI_USAGE_FILE`). أُضيف ترحيل تلقائي لملف `file_storage/ai-usage.json` القديم عند أول قراءة (rename ثم copy/unlink عند الفشل) مع اختبارات: المسار الافتراضي خارج `file_storage`، ترحيل الملف القديم، حذف القديم، وعدم تكرار الترحيل. أُضيف `.ai-usage/` إلى `.gitignore`، و`ReadWritePaths=/opt/abdou-store/file_storage /opt/abdou-store/.ai-usage` في systemd، و`mkdir -p file_storage .ai-usage` في `docs/deploy.md`، واختبار عقد systemd. التحقق الفعلي بعد توليد العينة: `.ai-usage/ai-usage.json` موجود (`{"2026-12":{"landing_ai":{"count":1}}}`)، و`file_storage/ai-usage.json` غير موجود، ولا يمكن قراءة `.ai-usage` عبر بادئة `/manus-storage`.
- **تحقق عدم الكتابة على `store-1`:** checksum قبل العينة `7a81fc9a299aa31984d930c601eedde941abe64c510f183185251688227a38ab` (`versions=41 · drafts=1 · products=10 · orders=37`) وبعدها **نفس الهاش بالضبط**؛ العينة تقرأ المنتج فقط ولا تنشئ صفوفًا، والصور التجريبية (لو نجحت) تُحفظ تحت نطاق `generated/990001` وليس مجلد المتجر.
- **عينة مولد الـlanding (`--store 30001 --product 30001 --length short`، منتج «تجريبي» الحقيقي، قراءة فقط):**
  - `gemini-3.8-flash` رجع `503 UNAVAILABLE` (ضغط عالٍ، بعد إعادة المحاولة مع backoff حتى 15s؛ رُفع عدد المحاولات إلى 4). تم التشغيل المؤقت بمتغير `LANDING_AI_MODEL=gemini-3.6-flash` (نفس سعر 3.8 حتى 2026-12-31: `$0.75/$3.75` لكل مليون).
  - النص: 4 أقسام AIDA + `microCommitment`، التوكن **3393 إدخال / 1295 إخراج**، زمن 63.5s، التكلفة التقديرية على السعر المدفوع **$0.007401** (الفئة المجانية الحالية = $0 فعليًا). العينة الكاملة في `docs/ai-landing-sample.md`. ملاحظة جودة: المنتج وصفه فارغ، فاستنتج النموذج «سنيكرز» وخصائص من الصورة رغم السعرين الصحيحين (2500/3000 دج)؛ شُدّد `prompts/landing-page.md` بمنع أخذ خصائص تقنية من الصورة عند غياب الوصف.
  - **الصور لم تُولَّد:** `gemini-3.1-flash-lite-image` رجع `429` بسبب `generate_content_free_tier_requests, limit: 0` على المفتاح المجاني؛ وجُرّب `gemini-2.5-flash-image` و`gemini-3.1-flash-image` ونفس النتيجة (`429`). يلزم تفعيل الفوترة/مفتاح مدفوع لنموذج الصور. التكلفة التقديرية للصور لو عملت: 4 مشاهد × `$0.0336` ≈ `$0.134` (بدون توكن إدخال الصورة المرجعية).
  - `scripts/ai-landing-sample.ts` صار يولّد النصوص + الصور افتراضيًا (مع `--no-images` للتخطي) ويكتب النص والصور والتكلفة في `docs/ai-landing-sample.md`، ويحلّ مفاتيح الصور القديمة `products/1/...` من `products/...` (مُختبر).
- **اختبارات:** `pnpm check` ✅؛ الاختبارات المتأثرة 45/45 ✅؛ `pnpm test` الكامل: 1043 ناجحًا + 5 متخطاة + **فشل واحد متذبذب** في `StorePublic.ui.test.tsx` (timeout تحت الحمل) نجح فورًا عند إعادة تشغيله منفردًا (2/2). لم يُشغَّل e2e جديد في هذا البند (لا تغيير سلوك واجهة/متجر؛ e2e السابق 15/15).
