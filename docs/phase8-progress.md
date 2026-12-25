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
| 8.2 | سرعة صفحة المنتج + Accessibility (هذا اليوم) | قيد التنفيذ |
| 8.3 | الصفحات القانونية وبيانات المتجر | لم يبدأ (التالي) |
| 8.4+ | بقية بنود الإطلاق | لم يبدأ |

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
