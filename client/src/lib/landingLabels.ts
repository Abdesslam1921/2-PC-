export type LandingFrameworkValue = "AIDA" | "PAS" | "BAB";

export type LandingAngleValue =
  | "result"
  | "visual_proof"
  | "mistake_discovery"
  | "comparison"
  | "objection"
  | "story_scene"
  | "maker_trust"
  | "sensation"
  | "price_math"
  | "direct_offer"
  | "value_anatomy"
  | "bundle";

export const LANDING_FRAMEWORK_OPTIONS: Array<{
  value: LandingFrameworkValue;
  name: string;
  tagline: string;
}> = [
  { value: "AIDA", name: "السبيكة AIDA", tagline: "قيمة واضحة وعرض مباشر" },
  { value: "PAS", name: "المنجم PAS", tagline: "من الألم للحل" },
  { value: "BAB", name: "الصياغة BAB", tagline: "قبل خام وبعد واجد" },
];

export const LANDING_ANGLE_OPTIONS: Array<{
  value: LandingAngleValue;
  label: string;
  description: string;
}> = [
  {
    value: "result",
    label: "النتيجة",
    description: "قبل وبعد في حياة الزبون",
  },
  {
    value: "visual_proof",
    label: "الإثبات بالعين",
    description: "دليل يتشاف ماشي يتحكى",
  },
  {
    value: "mistake_discovery",
    label: "اكتشاف الخطأ",
    description: "غلطة يديرها الزبون ولا السوق",
  },
  {
    value: "comparison",
    label: "المقارنة والاختيار",
    description: "بديلين والفرق الحقيقي",
  },
  {
    value: "objection",
    label: "الرد على الاعتراض",
    description: "أكبر سبب يخليه ما يشريش",
  },
  {
    value: "story_scene",
    label: "القصة والمشهد",
    description: "لحظة استعمال حقيقية",
  },
  {
    value: "maker_trust",
    label: "الصانع والثقة",
    description: "شكون وراء المنتج وكيفاش يخدم",
  },
  {
    value: "sensation",
    label: "الإحساس",
    description: "واش يحس ويشوف ويلمس كي يستعملو",
  },
  {
    value: "price_math",
    label: "حساب السعر",
    description: "تفكيك من مهارة السعر",
  },
  {
    value: "direct_offer",
    label: "العرض المباشر",
    description: "سعر وخيارات وخطوة وحدة",
  },
  {
    value: "value_anatomy",
    label: "تشريح القيمة",
    description: "واش داخل في السعر بالتفصيل",
  },
  {
    value: "bundle",
    label: "التركيبة ولا الحزمة",
    description: "واش يجمع العرض وعلاش مع بعض",
  },
];

export const FRAMEWORK_STAGE_LABELS: Record<string, string> = {
  attention: "انتباه",
  interest: "اهتمام",
  desire: "رغبة",
  action: "فعل",
  problem: "مشكلة",
  agitate: "تعميق الألم",
  solution: "الحل",
  before: "قبل",
  after: "بعد",
  bridge: "الجسر",
};

export function frameworkName(value: string | null | undefined) {
  if (!value) return "";
  return (
    LANDING_FRAMEWORK_OPTIONS.find(option => option.value === value)?.name ??
    value
  );
}

export function angleLabel(value: string | null | undefined) {
  if (!value) return null;
  return (
    LANDING_ANGLE_OPTIONS.find(option => option.value === value)?.label ?? value
  );
}

export function stageLabel(section: {
  frameworkStage?: string | null;
  aidaStage?: string | null;
}) {
  const stage = section.frameworkStage ?? section.aidaStage ?? "";
  return FRAMEWORK_STAGE_LABELS[stage] ?? stage.toUpperCase();
}
