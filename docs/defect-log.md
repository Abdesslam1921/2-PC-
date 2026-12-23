# سجل العيوب — Abdou Store

| التاريخ | المصدر | الصفحة/المسار | الوصف | الخطورة | الحالة |
|---|---|---|---|---|---|
| 2026-12-23 | تدقيق أمني 7.3 (قراءة فقط) | `/api/upload-whatsapp-media` | كان يتحقق من الجلسة/المستخدم/المتجر لكنه لا يتحقق أن `orderId` يخص المتجر ولا يحدّ الحجم/النوع. | عالية | مغلق — تحقق ملكية الطلب + حد بث 16MB + magic bytes + rate limit + صور عبر imageProcess (`d26639e`) |
| 2026-12-23 | تدقيق أمني 7.3 (قراءة فقط) | `/api/upload-whatsapp-media-agent` | كان رفع الوسائط بلا حد حجم صارم ولا allowlist بالـmagic bytes. | عالية | مغلق — نفس الضوابط + الاعتماد على `resolveCallCenterOrderForMedia` (`d26639e`) |
| 2026-12-23 | تدقيق أمني 7.3 (قراءة فقط) | `server/fileUpload.ts` (`parseFormData`) | كان يجمع كامل جسم الطلب فالذاكرة بلا حد ويعتمد mimetype/الامتداد. | عالية | مغلق — حد بايت أثناء البث + رفض مبكر 413 قبل تخزين الطلب (`d26639e`) |
| 2026-12-23 | تدقيق أمني 7.3 (قراءة فقط) | `/manus-storage/*` | كان يخدم HTML/SVG inline من نفس الأصل بلا `nosniff` ولا CSP ولا `Content-Disposition: attachment`. | عالية | مغلق — `nosniff` لكل الردود + allowlist (jpeg/png/webp/avif/pdf + mp4/webm لفيديو واتساب) + attachment/sandbox/octet-stream لغيرها + كاش immutable للأحجام الفريدة + `sendFile` مع Range/ETag/HEAD (`095c0c9` + الإصلاح النهائي) |
| 2026-12-23 | مراجعة أمنية 7.3 | `pnpm audit` / تبعيات المشروع | 72 تحذيراً (11 low · 30 moderate · 24 high · 7 critical؛ منها 22 في تبعيات الإنتاج) في حزم قائمة مثل `dompurify` و`undici` و`vite` و`axios`؛ **0 تحذيرات على `sharp@0.35.6`**. | عالية | مفتوح — بند منفصل خارج نطاق 7.3 (يحتاج خطة ترقية تبعيات) |
| 2026-12-23 | فحص 7.3 | فيديوهات واتساب عبر `/manus-storage` | صار رابط فيديو واتساب (mp4/webm) يُخدم للتحميل لا inline بعد سياسة `octet-stream/attachment`، ما قد يؤثر على جلب واتساب للفيديو. | متوسطة | مغلق — أُضيف `.mp4`/`.webm` (video/mp4 · video/webm) للـallowlist مع `nosniff` ودعم Range بعد التحقق منها بالـmagic bytes وقت الرفع وتخزينها تحت `whatsapp-media/` |
