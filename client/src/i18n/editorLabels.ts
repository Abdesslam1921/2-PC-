type Translate = (key: string, vars?: Record<string, string | number>) => string;

const LABEL_KEYS: Record<string, string> = {
  "شاحنة (توصيل)": "ed.lbl.truckDelivery",
  "نقود (دفع)": "ed.lbl.cashPayment",
  "درع (حماية)": "ed.lbl.shieldProtection",
  "إرجاع": "ed.lbl.return",
  "هاتف": "ed.lbl.phone",
  "نجمة": "ed.lbl.star",
  "قلب": "ed.lbl.heart",
  "هدية": "ed.lbl.gift",
  "علامة صح": "ed.lbl.check",
  "ساعة": "ed.lbl.clock",
  "لمعان": "ed.lbl.sparkles",
  "نص الإعلان": "ed.lbl.announcementText",
  "النص الثانوي": "ed.lbl.secondaryText",
  "إظهار البحث": "ed.lbl.showSearch",
  "إظهار السلة": "ed.lbl.showCart",
  "إظهار الحساب": "ed.lbl.showAccount",
  "العنوان الصغير": "ed.lbl.eyebrow",
  "العنوان الرئيسي": "ed.lbl.mainTitle",
  "الوصف": "ed.lbl.description",
  "نص الزر": "ed.lbl.buttonText",
  "صورة القسم": "ed.lbl.sectionImage",
  "العنوان": "ed.lbl.title",
  "العنوان الفرعي": "ed.lbl.subtitle",
  "عدد المنتجات": "ed.lbl.productsCount",
  "النص": "ed.lbl.bodyText",
  "نص التوقيع": "ed.lbl.signatureText",
  "السطر الثاني": "ed.lbl.secondLine",
  "نوع الخط": "ed.lbl.fontType",
  "Great Vibes (خط توقيع)": "ed.lbl.greatVibes",
  "Serif (كلاسيكي)": "ed.lbl.serif",
  "Mono (تقني)": "ed.lbl.mono",
  "لون التوقيع": "ed.lbl.signatureColor",
  "إظهار الزخرفة": "ed.lbl.showOrnament",
  "وصف المتجر": "ed.lbl.storeDescription",
  "جواب «تتبع الطلب»": "ed.lbl.trackOrderAnswer",
  "جواب «سياسة الإرجاع»": "ed.lbl.returnsAnswer",
  "رقم الهاتف": "ed.lbl.phoneNumber",
  "رابط فيسبوك": "ed.lbl.facebookLink",
  "رابط إنستغرام": "ed.lbl.instagramLink",
  "رقم واتساب": "ed.lbl.whatsappNumber",
  "اسم الفئة": "ed.lbl.categoryName",
  "صورة الفئة": "ed.lbl.categoryImage",
  "لون خلفية الفئة": "ed.lbl.categoryBg",
  "النص الأساسي": "ed.lbl.primaryText",
  "الأيقونة": "ed.lbl.icon",
  "لون خلفية البطاقة": "ed.lbl.cardBg",
  "نوع الخلفية": "ed.lbl.bgType",
  "لون صلب": "ed.lbl.solidColor",
  "تدرّج": "ed.lbl.gradient",
  "لون الخلفية": "ed.lbl.bgColor",
  "التدرّج — من": "ed.lbl.gradientFrom",
  "التدرّج — إلى": "ed.lbl.gradientTo",
  "زاوية التدرّج (درجة)": "ed.lbl.gradientAngle",
  "صورة الخلفية": "ed.lbl.bgImage",
  "لون النص": "ed.lbl.textColor",
  "لون النص الباهت": "ed.lbl.textMutedColor",
  "لون الحدود": "ed.lbl.borderColor",
  "سماكة الحدود (px)": "ed.lbl.borderWidth",
  "انحناء الحواف (px)": "ed.lbl.radius",
  "الحشوة الرأسية (px)": "ed.lbl.paddingY",
  "خلفية القسم": "ed.lbl.groupBg",
  "النص والخط": "ed.lbl.groupTextFont",
  "الحدود والحواف": "ed.lbl.groupBordersRadius",
  "الحشوة": "ed.lbl.groupPadding",
  "الفئات المخصّصة": "ed.lbl.customCategories",
  "عناصر المزايا": "ed.lbl.benefitItems",
};

export function editorLabel(t: Translate, arabic: string) {
  const key = LABEL_KEYS[arabic];
  return key ? t(key) : arabic;
}

export function sectionTypeLabel(
  t: Translate,
  type: string,
  fallback: string
) {
  const key = `ed.section.${type}`;
  const translated = t(key);
  return translated === key ? fallback : translated;
}
