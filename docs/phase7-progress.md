# Phase 7 — أساسات الإطلاق (كود فقط)

> يُحدَّث هذا الملف بعد كل بند ويُcommit. لا migrations بلا موافقة صريحة، ولا تعديل على البنود خارج الترتيب.

## الترتيب المعتمد

| البند | العنوان | الحالة |
|---|---|---|
| 7.1 | فصل المفاتيح (`JWT_SECRET` للجلسات · `SECRETS_ENCRYPTION_KEY` للتشفير · `MEDIA_SIGNING_KEY` لتوقيع `/api/media`) + نسخ v1/v2 + سكربت إعادة تشفير + حارس إنتاج | **مكتمل** |
| 7.2 | ثيم الصفحات الداخلية (منتج/باقة/فئة/سلة/دفع/شكر) | لم يبدأ |
| 7.3 | خط أنابيب الصور (ضغط + WebP/AVIF + أحجام + `srcset/sizes`) | لم يبدأ |
| 7.4 | outbox إجراءات Call Center + إشعارات المعيَّن فقط | لم يبدأ |
| 7.5 | الجداول المتبقية (المنتجات ← ProShip ← بقية اللوحة) عبر `ResponsiveView` | لم يبدأ |
| 7.6 | بنود صغيرة (تباين، أهداف لمس، `trust proxy`، إلخ) | لم يبدأ |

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
