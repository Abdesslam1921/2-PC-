# مقارنة النماذج الخفيفة — 10 رسائل دارجة جزائرية واقعية

- التاريخ: 2026-12-27T15:47:44.892Z
- البيانات: منتج ومتجر وهميان بالكامل (لا بيانات حقيقية).
- التعليمات: prompts/darija-dz.md + prompts/landing-page.md (نفس الدليلين المستعملين في السيرفر).
- التكاليف تقديرية حسب أسعار الوثائق الرسمية (دولار لكل مليون توكن) وقد تختلف الفاتورة الفعلية.

## مزودون متخطَّون (لا مفاتيح)

- Claude Haiku 5.5 (claude-haiku-5-5): لم يُجرَّب — ANTHROPIC_API_KEY غير مضبوط.
- GPT-6 Luna (gpt-6-luna): لم يُجرَّب — OPENAI_API_KEY غير مضبوط.
- DeepSeek V4.1 Flash (deepseek-flash): لم يُجرَّب — DEEPSEEK_API_KEY غير مضبوط.
- Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite): لم يُجرَّب — GEMINI_API_KEY غير مضبوط.

## النتيجة

لم يُجرَّب أي نموذج لأن مفاتيح المزودين غير مضبوطة على السيرفر. أضف واحدًا أو أكثر من GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY / DEEPSEEK_API_KEY في ملف .env ثم أعد تشغيل `pnpm ai:compare`.
