# مراجع التصميم والحقوق (Design Credits)

| القالب | المرجع | صاحب التصميم | الرخصة | ما استُخدم | حالة الدمج |
|---|---|---|---|---|---|
| قالب عام 1 (`showcase`) | [E-commerce web App UI - Figma (Community)](https://www.figma.com/design/hh9TDPI60L9hpvxTUNv5WI/E-commerce-web-App-UI---Figma--Community-?node-id=0-1&p=f) | غير مثبت (نسخة شخصية منسوخة لا تُظهر صاحب الملف الأصلي) | غير مثبتة (لا يُدّعى CC BY ولا وجود إذن من صاحب الملف) | مرجع هيكلي وتاريخي في المسودة الأولى فقط (بين `3435584` و`b76beb0`)؛ أُعيد بناء قالب `showcase` في `89819a0`، والنسخة الحالية بلا أصول ولا ألوان ولا خطوط ولا نصوص ولا صور ولا أيقونات ولا كود من Figma | رُفع قفل الدمج بقرار المالك لعدم وجود أي أصل منقول من Figma (مع توثيق التاريخ دون ادّعاء رخصة أو إذن) |
| أيقونات الواجهة (`showcase`) | [Rune Icons (`Runeicons/runeicons`)](https://github.com/Runeicons/runeicons) — [runeicons.com](https://runeicons.com) | Rune Icons Team | Apache License 2.0 (الجزء 1: الأيقونات فقط، بدون شعارات العلامات التجارية) | ملفات SVG مفردة بنمط `outline` (`public/normal/`): `search`, `shopping-bag`, `menu`, `arrow-left`, `arrow-right`, `chevron-left`, `chevron-right`, `x`, `phone`, `mail`, `check` | جاهز للدمج (Apache 2.0) |
| `luxury-minimal` (Luxury Minimal) | إلهام هيكلي عام فقط (تصميم هادئ بمساحات واسعة، عرض كامل الحافة في الرئيسية، وصورة منتج بدون قص في صفحة المنتج) | غير مرتبط بعلامة تجارية؛ في معاينة التاجر فقط يعيد استخدام صور العرض المحلية من `client/public/demo/showcase/` الموثّقة أدناه | أيقونات `lucide-react` الموجودة في المشروع + إعادة استخدام صور العرض التجريبية المحلية لـ`showcase` في المعاينة فقط (صفر أصول خارجية جديدة) | الهيكل والإيقاع البصري فقط — بدون اسم أو شعار أو ألوان أو صور أي علامة تجارية معروفة | جاهز للمراجعة (لا أصول خارجية جديدة) |
| `athletic-editorial` (Athletic Editorial) | إلهام هيكلي رياضي تحريري عام فقط (صور كبيرة حافة-لحافة، عناوين ثقيلة، أقسام تحريرية، وبطاقات واضحة) | غير مرتبط بعلامة تجارية؛ أصول عرض مخصصة مولّدة محلياً بأداة توليد الصور المدمجة (Nano Banana) ومضغوطة إلى WebP عبر `sharp` | أيقونات `lucide-react` الموجودة في المشروع + 17 أصلاً مخصصاً مولّداً بـ Nano Banana؛ صفر أصول خارجية وصفر صور من `showcase` | الهيكل والإيقاع البصري فقط — بلا وجوه ولا شعارات ولا نصوص ولا أي هوية لعلامة Nike أو غيرها | مكتمل الأصول (17/17 جاهز) |
| `tech-showcase` (Tech Showcase — تقنية وإلكترونيات) | إلهام هيكلي تقني عام فقط (هيرو بسلايدر، شبكة Bento غير متماثلة، فئات مصورة، وصفحة منتج مهيأة للخيارات) | غير مرتبط بعلامة تجارية؛ 5 أصول مولّدة بـ `image-generator` (**Nano Banana**) + 12 صورة مرخصة محملة محلياً من **Unsplash** و**Pexels**، ومحولة/مضغوطة إلى WebP عبر `sharp` (`sharp` أداة تحويل وضغط وليست مصدر توليد) | أيقونات `lucide-react` + 17 أصلاً مخصصاً في `client/public/demo/tech-showcase/` (Unsplash License + Pexels License + Nano Banana؛ صفر صور من `showcase`/`athletic-editorial`، صفر hotlink) | الهيكل والإيقاع البصري فقط — بلا وجوه ولا شعارات ولا علامات تجارية | **مكتمل الأصول (17/17 جاهز)** |

## صور العرض التجريبية لقالب `showcase` (`client/public/demo/showcase/`)

تُستخدم هذه الصور حصراً للعرض التجريبي والمعاينة المحلية بدون أي علامات تجارية، وتم ضغطها محلياً إلى WebP عبر `sharp`.

| الموضع (Slot) | اسم الملف | المنصة | المصوّر | رابط صفحة الصورة | الرخصة | الوصف بالعربية |
|---|---|---|---|---|---|---|
| `hero-1-desktop` | `hero-1-desktop.webp` | Pexels | Max Vakhtbovych | [pexels.com/photo/apartment-interior-with-bed-near-windows-with-curtains-6585757](https://www.pexels.com/photo/apartment-interior-with-bed-near-windows-with-curtains-6585757/) | Pexels License | مساحة داخلية عصرية هادئة بإضاءة طبيعية واسعة ونوافذ وستائر محايدة مناسبة لواجهة سطح المكتب. |
| `hero-1-mobile` | `hero-1-mobile.webp` | Pexels | Max Vakhtbovych | [pexels.com/photo/stylish-living-room-with-comfy-couch-and-round-coffee-table-6580416](https://www.pexels.com/photo/stylish-living-room-with-comfy-couch-and-round-coffee-table-6580416/) | Pexels License | غرفة معيشة أنيقة بأريكة مريحة وطاولة قهوة دائرية بإطار عمودي مناسب لواجهة الجوال. |
| `hero-2-desktop` | `hero-2-desktop.webp` | Pexels | Beyza Kılıçdere | [pexels.com/photo/bright-modern-living-room-with-soft-white-interiors-29012619](https://www.pexels.com/photo/bright-modern-living-room-with-soft-white-interiors-29012619/) | Pexels License | صالون عصري مشرق بألوان بيضاء ناعمة وتصميم نظيف مناسب للشريحة الثانية على سطح المكتب. |
| `hero-2-mobile` | `hero-2-mobile.webp` | Pexels | Karolina Grabowska | [pexels.com/photo/brown-plant-on-white-ceramic-vase-4207892](https://www.pexels.com/photo/brown-plant-on-white-ceramic-vase-4207892/) | Pexels License | مزهرية سيراميك بيضاء بنباتات جافة فوق قاعدة رخامية بتكوين عمودي بسيط ومناسب للجوال. |
| `prod-1` | `prod-1.webp` | Pexels | Eneida Nieves | [pexels.com/photo/black-metal-desk-lamp-1112598](https://www.pexels.com/photo/black-metal-desk-lamp-1112598/) | Pexels License | مصباح مكتب معدني أسود بسيط فوق طاولة خشبية بإضاءة دافئة. |
| `prod-2` | `prod-2.webp` | Pexels | Andreea Ch | [pexels.com/photo/green-potted-plant-on-white-ceramic-vase-1166644](https://www.pexels.com/photo/green-potted-plant-on-white-ceramic-vase-1166644/) | Pexels License | نبتة خضراء داخل مزهرية سيراميك بيضاء على خلفية نظيفة ومحايدة. |
| `prod-3` | `prod-3.webp` | Pexels | Eric Mufasa | [pexels.com/photo/two-assorted-color-padded-chairs-near-side-table-1350789](https://www.pexels.com/photo/two-assorted-color-padded-chairs-near-side-table-1350789/) | Pexels License | كرسيان عصريان مبطنان بألوان هادئة بجانب طاولة جانبية بسيطة. |
| `prod-4` | `prod-4.webp` | Pexels | Sound On | [pexels.com/photo/white-wireless-headphones-3394650](https://www.pexels.com/photo/white-wireless-headphones-3394650/) | Pexels License | سماعات لاسلكية بيضاء بتصوير استوديو علوي نظيف على خلفية بيضاء. |
| `prod-5` | `prod-5.webp` | Pexels | Denys Mikhalevych | [pexels.com/photo/leather-bags-on-white-wooden-shelf-9327162](https://www.pexels.com/photo/leather-bags-on-white-wooden-shelf-9327162/) | Pexels License | حقائب جلدية بألوان هادئة معروضة بأسلوب منظم على رف خشبي أبيض. |
| `prod-6` | `prod-6.webp` | Pexels | Karolina Grabowska | [pexels.com/photo/composition-of-cosmetic-bottle-with-pink-rose-petals-and-wooden-plate-4041392](https://www.pexels.com/photo/composition-of-cosmetic-bottle-with-pink-rose-petals-and-wooden-plate-4041392/) | Pexels License | زجاجة قطارة كهرمانية بدون علامة تجارية مع صحن خشبي وتكوين هادئ للعناية أو الديكور. |

## صور العرض التجريبية لقالب `athletic-editorial` (`client/public/demo/athletic-editorial/`)

تُستخدم هذه الصور حصراً للعرض التجريبي ومعاينة التاجر لقالب `athletic-editorial` فقط، ولا تظهر للعملاء في المتجر العام (`allowDemo={false}` + `stripDemoAssetUrl`). تم توليدها بأداة `image-generator` (**Nano Banana**) وضغطها محلياً إلى WebP عبر `sharp`، وفُحصت بصرياً صورةً بصورة: **بلا وجوه، بلا شعارات، بلا نصوص أو أرقام، وبلا أي هوية تجارية**.

| الموضع (Slot) | اسم الملف | الأبعاد | الوزن | المصدر / طريقة التوليد | الحالة والوصف |
|---|---|---|---|---|---|
| `hero-1-desktop` | `hero-1-desktop.webp` | `1440×810` | `96.5 KB` | Nano Banana + `sharp` WebP | جاهز — ساقان من الركبة للأسفل بحذاء جري أسود/أبيض على مضمار رطب يساراً مع فراغ داكن يميناً للعنوان العربي. |
| `hero-1-mobile` | `hero-1-mobile.webp` | `780×975` | `66.4 KB` | Nano Banana + `sharp` WebP | جاهز — كاحلان وحذاء جري في النصف العلوي مع رذاذ ماء وفراغ داكن أسفل للعنوان العربي. |
| `hero-2-desktop` | `hero-2-desktop.webp` | `1440×810` | `55.6 KB` | Nano Banana + `sharp` WebP | جاهز — سترة مقاومة للرياح وحقيبة جيم سوداوان على مقعد خرساني يساراً وفراغ داكن يميناً. |
| `hero-2-mobile` | `hero-2-mobile.webp` | `780×975` | `24.0 KB` | Nano Banana + `sharp` WebP | جاهز — سترة وحقيبة جيم في النصف العلوي مع فراغ داكن أسفل للعنوان العربي. |
| `hero-3-desktop` | `hero-3-desktop.webp` | `1440×810` | `97.2 KB` | Nano Banana + `sharp` WebP | جاهز — كيتل بيل ودمبلز سداسية وحبل قفز (بلا أرقام) يساراً وفراغ داكن يميناً. |
| `hero-3-mobile` | `hero-3-mobile.webp` | `780×975` | `57.6 KB` | Nano Banana + `sharp` WebP | جاهز — صورة عمودية أصلية لمعدات تدريب في النصف العلوي مع توهج دافئ خفيف وفراغ داكن أسفل للعنوان العربي. |
| `promo-editorial` | `promo-editorial.webp` | `1200×900` | `185.3 KB` | Nano Banana + `sharp` WebP | جاهز — حذاء جري أسود/أبيض على مضمار أحمر طوبي بإضاءة ذهبية، بلا أرقام مسارات. |
| `cat-shoes` | `cat-shoes.webp` | `720×960` | `43.7 KB` | Nano Banana + `sharp` WebP | جاهز — فئة **أحذية**: حذاء جري مائل فوق حجر داكن بإضاءة حواف حادة. |
| `cat-apparel` | `cat-apparel.webp` | `720×960` | `33.8 KB` | Nano Banana + `sharp` WebP | جاهز — فئة **ملابس رياضية**: سترة وقميص تدريب داكنان على حامل معدني أمام خرسانة معمارية. |
| `cat-accessories` | `cat-accessories.webp` | `720×960` | `25.0 KB` | Nano Banana + `sharp` WebP | جاهز — فئة **إكسسوارات**: حقيبة جيم سوداء وقارورة فولاذية معزولة على حجر داكن. |
| `cat-training` | `cat-training.webp` | `720×960` | `75.7 KB` | Nano Banana + `sharp` WebP | جاهز — فئة **تدريب**: كيتل بيل وحبل قفز وقفازات تدريب سوداء على أرضية مطاطية داكنة. |
| `prod-1` | `prod-1.webp` | `800×1000` | `31.3 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **حذاء جري خفيف بوسادة هوائية** على خلفية استوديو `#F2F2F2`. |
| `prod-2` | `prod-2.webp` | `800×1000` | `22.4 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **سترة تدريب مقاومة للرياح** على خلفية استوديو `#F2F2F2`. |
| `prod-3` | `prod-3.webp` | `800×1000` | `18.0 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **حقيبة جيم عملية متعددة الجيوب** على خلفية استوديو `#F2F2F2`. |
| `prod-4` | `prod-4.webp` | `800×1000` | `6.4 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **قارورة رياضية حرارية فولاذية** على خلفية استوديو `#F2F2F2`. |
| `prod-5` | `prod-5.webp` | `800×1000` | `22.0 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **طقم حبل قفز وقفازات تدريب** على خلفية استوديو `#F2F2F2`. |
| `prod-6` | `prod-6.webp` | `800×1000` | `17.3 KB` | Nano Banana + `sharp` WebP | جاهز — منتج: **شورت رياضي خفيف سريع الجفاف** على خلفية استوديو `#F2F2F2`. |

## صور العرض التجريبية لقالب `tech-showcase` (`client/public/demo/tech-showcase/`)

- **العدد النهائي:** **17 / 17** أصلاً فريداً بصيغة WebP مضغوطة محلياً داخل `client/public/demo/tech-showcase/` (بلا تكرار صورة بين موضعين، وبلا إعادة استعمال صور `showcase` أو `athletic-editorial`، وبلا أي hotlink).
- **مصادر الأصول:**
  - 5 أصول مولّدة سابقاً بأداة `image-generator` (**Nano Banana**).
  - 12 صورة مرخصة محمّلة محلياً من **Unsplash** (Unsplash License) و**Pexels** (Pexels License)، وكلتاهما تسمحان بالاستعمال التجاري والتعديل والقص.
- **أداة التحويل والضغط والتعديل:** `sharp` (قص `fit: cover` للأبعاد المستهدفة، ضبط طفيف للسطوع والتشبع، وتدرّج ليلي `#0B1220` يميناً في `hero-1-desktop.webp` و`hero-2-desktop.webp` لضمان مساحة آمنة للنص العربي RTL، وضغط WebP بجودة `82`). `sharp` أداة تحويل وضغط فقط وليست مصدر توليد.
- **الفحص البصري:** كل صورة فُحصت بصرياً بعد التنزيل: بلا وجوه أو أشخاص، بلا شعارات، بلا نصوص تسويقية أو علامات تجارية معروفة.

| الموضع (Slot) | اسم الملف | الموقع / المصدر | رابط صفحة الصورة | المصوّر / الحساب | الرخصة | الأبعاد والوزن | التعديلات (قص / ألوان) |
|---|---|---|---|---|---|---|---|
| `hero-1-desktop` | `hero-1-desktop.webp` | Unsplash | [unsplash.com/photos/WKc_s4P4mQg](https://unsplash.com/photos/black-and-gray-headphones-on-black-surface-WKc_s4P4mQg) | Marius Cern | Unsplash License | `1440×810` / `7.1 KB` | قص `16:9` مع محاذاة يسار + تدرّج `#0B1220` يميناً + سطوع `1.05` / تشبع `0.90` + WebP q82 |
| `hero-1-mobile` | `hero-1-mobile.webp` | Nano Banana | توليد محلي | `image-generator` | مخصص للمشروع | `780×975` / `17.5 KB` | تحويل وضغط WebP q82 عبر `sharp` |
| `hero-2-desktop` | `hero-2-desktop.webp` | Unsplash | [unsplash.com/photos/XqCPROiO7Fw](https://unsplash.com/photos/a-close-up-of-a-watch-on-a-table-XqCPROiO7Fw) | Indra Projects | Unsplash License | `1440×810` / `30.6 KB` | قص `16:9` مع محاذاة يسار + تدرّج `#0B1220` يميناً + سطوع `0.98` / تشبع `0.85` + WebP q82 |
| `hero-2-mobile` | `hero-2-mobile.webp` | Nano Banana | توليد محلي | `image-generator` | مخصص للمشروع | `780×975` / `30.7 KB` | تحويل وضغط WebP q82 عبر `sharp` |
| `hero-3-desktop` | `hero-3-desktop.webp` | Nano Banana | توليد محلي | `image-generator` | مخصص للمشروع | `1440×810` / `40.5 KB` | تحويل وضغط WebP q82 عبر `sharp` |
| `hero-3-mobile` | `hero-3-mobile.webp` | Nano Banana | توليد محلي | `image-generator` | مخصص للمشروع | `780×975` / `31.9 KB` | تحويل وضغط WebP q82 عبر `sharp` |
| `promo-tech` | `promo-tech.webp` | Nano Banana | توليد محلي | `image-generator` | مخصص للمشروع | `1200×900` / `95.3 KB` | تحويل وضغط WebP q82 عبر `sharp` |
| `cat-audio` | `cat-audio.webp` | Unsplash | [unsplash.com/photos/SAS0lq2QGLs](https://unsplash.com/photos/a-pair-of-headphones-sitting-on-top-of-each-other-SAS0lq2QGLs) | Adrian Regeci | Unsplash License | `720×960` / `10.4 KB` | قص `3:4` وسط + تشبع `0.80` + WebP q82 |
| `cat-wearables` | `cat-wearables.webp` | Pexels | [pexels.com/photo/11700618](https://www.pexels.com/photo/modern-smartwatch-displaying-time-on-a-sleek-dark-gray-surface-perfect-for-tech-enthusiasts-11700618/) | حساب Pexels (غير ظاهر عبر البحث) | Pexels License | `720×960` / `12.6 KB` | قص `3:4` وسط + سطوع `0.95` / تشبع `0.85` + WebP q82 |
| `cat-charging` | `cat-charging.webp` | Pexels | [pexels.com/photo/3921632](https://www.pexels.com/photo/a-collection-of-electrical-plugs-and-a-usb-c-charger-on-a-marble-tabletop-3921632/) | Ready Made (`ready-made`) | Pexels License | `720×960` / `25.6 KB` | قص `3:4` وسط + سطوع `0.92` / تشبع `0.85` + WebP q82 |
| `cat-accessories` | `cat-accessories.webp` | Unsplash | [unsplash.com/photos/N2dEtfTdLyE](https://unsplash.com/photos/a-computer-keyboard-rests-on-a-metallic-shelf-N2dEtfTdLyE) | giuse | Unsplash License | `720×960` / `17.8 KB` | قص `3:4` يسار + سطوع `0.96` / تشبع `0.80` + WebP q82 |
| `prod-1` | `prod-1.webp` | Unsplash | [unsplash.com/photos/oXXc-s5nNy8](https://unsplash.com/photos/black-and-white-photo-of-headphones-oXXc-s5nNy8) | Sebastian Banasiewcz | Unsplash License | `800×1000` / `19.1 KB` | قص `4:5` وسط + سطوع `1.04` / تشبع `0.85` + WebP q82 |
| `prod-2` | `prod-2.webp` | Unsplash | [unsplash.com/photos/FPEBZJLD8Rs](https://unsplash.com/photos/a-watch-with-a-black-face-FPEBZJLD8Rs) | pratik prasad | Unsplash License | `800×1000` / `10.5 KB` | قص `4:5` وسط + سطوع `0.98` / تشبع `0.92` + WebP q82 |
| `prod-3` | `prod-3.webp` | Unsplash | [unsplash.com/photos/yxAxZHo1r2I](https://unsplash.com/photos/pair-of-gray-headset-with-case-yxAxZHo1r2I) | I'M ZION | Unsplash License | `800×1000` / `58.2 KB` | قص `4:5` وسط + سطوع `1.02` / تشبع `0.88` + WebP q82 |
| `prod-4` | `prod-4.webp` | Pexels | [pexels.com/photo/4072683](https://www.pexels.com/photo/photo-of-black-power-bank-4072683/) | Markus Winkler | Pexels License | `800×1000` / `37.4 KB` | قص `4:5` وسط + سطوع `0.96` / تشبع `0.95` + WebP q82 |
| `prod-5` | `prod-5.webp` | Pexels | [pexels.com/photo/3921704](https://www.pexels.com/photo/photo-of-black-power-bank-3921704/) | Ready Made (`ready-made`) | Pexels License | `800×1000` / `26.3 KB` | قص `4:5` وسط + سطوع `0.94` / تشبع `0.85` + WebP q82 |
| `prod-6` | `prod-6.webp` | Unsplash | [unsplash.com/photos/hBnrHQ_Q76A](https://unsplash.com/photos/a-computer-mouse-and-keyboard-on-a-desk-hBnrHQ_Q76A) | Robert Torres | Unsplash License | `800×1000` / `14.8 KB` | قص `4:5` وسط + سطوع `0.98` / تشبع `0.88` + WebP q82 |

*(لا تظهر هذه الصور في المتجر العام مطلقاً: `allowDemo={false}` + `stripTechDemoAssetUrl`.)*
