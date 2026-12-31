import { generateImage } from "./_core/imageGeneration";
import { invokeLLM } from "./_core/llm";
import { systemPromptForFeature } from "./_core/ai/prompts";
import { storageGetSignedUrl } from "./storage";
import { computeLandingPrice, type LandingPriceOfferInput } from "./landingPrice";

export type LandingLength = "short" | "medium" | "long";

export const LANDING_FRAMEWORKS = ["AIDA", "PAS", "BAB"] as const;
export type LandingFramework = (typeof LANDING_FRAMEWORKS)[number];

export const LANDING_ANGLES = [
  "result",
  "visual_proof",
  "mistake_discovery",
  "comparison",
  "objection",
  "story_scene",
  "maker_trust",
  "sensation",
  "price_math",
  "direct_offer",
  "value_anatomy",
  "bundle",
] as const;
export type LandingAngle = (typeof LANDING_ANGLES)[number];

export const LANDING_FRAMEWORK_STAGES = [
  "attention",
  "interest",
  "desire",
  "action",
  "problem",
  "agitate",
  "solution",
  "before",
  "after",
  "bridge",
] as const;
export type FrameworkStage = (typeof LANDING_FRAMEWORK_STAGES)[number];
export type AidaStage = Extract<
  FrameworkStage,
  "attention" | "interest" | "desire" | "action"
>;
export type LandingAwarenessLevel = 1 | 2 | 3 | 4 | 5;

export type LandingGenerationProduct = {
  title: string;
  description: string;
  productType: string | null;
  collectionName: string | null;
  price: string | null;
  compareAtPrice: string | null;
  images: Array<{ url: string; storageKey: string; altText: string | null }>;
  bundles?: LandingPriceOfferInput[];
  variants: Array<{
    color: string | null;
    size: string | null;
    price: string | null;
    available: boolean;
  }>;
};

export type GeneratedMicroCommitment = {
  question: string;
  options: string[];
  ctaLabel: string | null;
};

export type GeneratedLandingSection = {
  frameworkStage: FrameworkStage;
  sectionType: string;
  eyebrow: string | null;
  headline: string;
  body: string;
  bullets: string[];
  ctaLabel: string | null;
  microCommitment: GeneratedMicroCommitment | null;
  visualBrief: string;
};

export type GeneratedLandingDraft = {
  designSystem: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundTone: string;
    visualMood: string;
  };
  angle: LandingAngle;
  awarenessLevel: LandingAwarenessLevel;
  sections: GeneratedLandingSection[];
};

export type GeneratedLandingScene = {
  position: number;
  url: string;
  prompt: string;
};

export type LandingSectionPlanStep = {
  sectionType: string;
  frameworkStage: FrameworkStage;
};

export const LANDING_SECTION_PLANS: Record<
  LandingFramework,
  Record<LandingLength, LandingSectionPlanStep[]>
> = {
  AIDA: {
    short: [
      { sectionType: "hero", frameworkStage: "attention" },
      { sectionType: "problem", frameworkStage: "interest" },
      { sectionType: "solution", frameworkStage: "desire" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    medium: [
      { sectionType: "hero", frameworkStage: "attention" },
      { sectionType: "problem", frameworkStage: "interest" },
      { sectionType: "solution", frameworkStage: "desire" },
      { sectionType: "proof", frameworkStage: "desire" },
      { sectionType: "objection", frameworkStage: "desire" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    long: [
      { sectionType: "hero", frameworkStage: "attention" },
      { sectionType: "problem", frameworkStage: "interest" },
      { sectionType: "story", frameworkStage: "interest" },
      { sectionType: "solution", frameworkStage: "desire" },
      { sectionType: "proof", frameworkStage: "desire" },
      { sectionType: "value", frameworkStage: "desire" },
      { sectionType: "objection", frameworkStage: "desire" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
  },
  PAS: {
    short: [
      { sectionType: "problem", frameworkStage: "problem" },
      { sectionType: "agitate", frameworkStage: "agitate" },
      { sectionType: "solution", frameworkStage: "solution" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    medium: [
      { sectionType: "problem", frameworkStage: "problem" },
      { sectionType: "agitate", frameworkStage: "agitate" },
      { sectionType: "failed_solutions", frameworkStage: "agitate" },
      { sectionType: "solution", frameworkStage: "solution" },
      { sectionType: "objection", frameworkStage: "solution" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    long: [
      { sectionType: "problem", frameworkStage: "problem" },
      { sectionType: "agitate", frameworkStage: "agitate" },
      { sectionType: "story", frameworkStage: "agitate" },
      { sectionType: "solution", frameworkStage: "solution" },
      { sectionType: "proof", frameworkStage: "solution" },
      { sectionType: "value", frameworkStage: "solution" },
      { sectionType: "objection", frameworkStage: "solution" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
  },
  BAB: {
    short: [
      { sectionType: "before", frameworkStage: "before" },
      { sectionType: "after", frameworkStage: "after" },
      { sectionType: "bridge", frameworkStage: "bridge" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    medium: [
      { sectionType: "before", frameworkStage: "before" },
      { sectionType: "after", frameworkStage: "after" },
      { sectionType: "failed_solutions", frameworkStage: "before" },
      { sectionType: "bridge", frameworkStage: "bridge" },
      { sectionType: "objection", frameworkStage: "bridge" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
    long: [
      { sectionType: "before", frameworkStage: "before" },
      { sectionType: "after", frameworkStage: "after" },
      { sectionType: "story", frameworkStage: "after" },
      { sectionType: "bridge", frameworkStage: "bridge" },
      { sectionType: "proof", frameworkStage: "bridge" },
      { sectionType: "value", frameworkStage: "bridge" },
      { sectionType: "objection", frameworkStage: "bridge" },
      { sectionType: "cta", frameworkStage: "action" },
    ],
  },
};

export function getLandingSectionPlan(
  framework: LandingFramework,
  length: LandingLength
): LandingSectionPlanStep[] {
  return LANDING_SECTION_PLANS[framework][length];
}

export const LANDING_ANGLE_LABELS: Record<LandingAngle, string> = {
  result: "النتيجة",
  visual_proof: "الإثبات بالعين",
  mistake_discovery: "اكتشاف الخطأ",
  comparison: "المقارنة والاختيار",
  objection: "الرد على الاعتراض",
  story_scene: "القصة والمشهد",
  maker_trust: "الصانع والثقة",
  sensation: "الإحساس",
  price_math: "حساب السعر",
  direct_offer: "العرض المباشر",
  value_anatomy: "تشريح القيمة",
  bundle: "التركيبة ولا الحزمة",
};

const FRAMEWORK_LABELS: Record<LandingFramework, string> = {
  AIDA: "السبيكة AIDA",
  PAS: "المنجم PAS",
  BAB: "الصياغة BAB",
};

const outputSchema = {
  name: "ai_landing_draft",
  strict: true,
  schema: {
    type: "object",
    properties: {
      designSystem: {
        type: "object",
        properties: {
          primaryColor: { type: "string" },
          secondaryColor: { type: "string" },
          accentColor: { type: "string" },
          backgroundTone: { type: "string" },
          visualMood: { type: "string" },
        },
        required: [
          "primaryColor",
          "secondaryColor",
          "accentColor",
          "backgroundTone",
          "visualMood",
        ],
        additionalProperties: false,
      },
      angle: { type: "string", enum: [...LANDING_ANGLES] },
      awarenessLevel: { type: "integer", minimum: 1, maximum: 5 },
      sections: {
        type: "array",
        items: {
          type: "object",
          properties: {
            frameworkStage: {
              type: "string",
              enum: [...LANDING_FRAMEWORK_STAGES],
            },
            sectionType: { type: "string" },
            eyebrow: { type: ["string", "null"] },
            headline: { type: "string" },
            body: { type: "string" },
            bullets: { type: "array", items: { type: "string" } },
            ctaLabel: { type: ["string", "null"] },
            microCommitment: {
              type: ["object", "null"],
              properties: {
                question: { type: "string" },
                options: {
                  type: "array",
                  items: { type: "string" },
                  minItems: 2,
                  maxItems: 4,
                },
                ctaLabel: { type: ["string", "null"] },
              },
              required: ["question", "options", "ctaLabel"],
              additionalProperties: false,
            },
            visualBrief: { type: "string" },
          },
          required: [
            "frameworkStage",
            "sectionType",
            "eyebrow",
            "headline",
            "body",
            "bullets",
            "ctaLabel",
            "microCommitment",
            "visualBrief",
          ],
          additionalProperties: false,
        },
      },
    },
    required: ["designSystem", "angle", "awarenessLevel", "sections"],
    additionalProperties: false,
  },
} as const;

function visibleContent(content: unknown) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter(
      (part): part is { type: "text"; text: string } =>
        Boolean(part) &&
        typeof part === "object" &&
        "type" in part &&
        (part as { type?: unknown }).type === "text" &&
        "text" in part &&
        typeof (part as { text?: unknown }).text === "string"
    )
    .map(part => part.text)
    .join("");
}

function normalizeMicroCommitment(
  raw: unknown
): GeneratedMicroCommitment | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const question =
    typeof record.question === "string" ? record.question.trim() : "";
  const options = Array.isArray(record.options)
    ? record.options
        .filter((option): option is string => typeof option === "string")
        .map(option => option.trim())
        .filter(Boolean)
    : [];
  if (!question || options.length < 2) return null;
  const ctaLabel =
    typeof record.ctaLabel === "string" ? record.ctaLabel.trim() : "";
  return {
    question,
    options: options.slice(0, 4),
    ctaLabel: ctaLabel || null,
  };
}

function planPromptText(plan: LandingSectionPlanStep[]) {
  return plan
    .map(
      (step, index) =>
        `${index + 1}. ${step.sectionType}/${step.frameworkStage}`
    )
    .join("، ");
}

export function validateLandingDraft(
  raw: unknown,
  options: {
    framework: LandingFramework;
    length: LandingLength;
    requestedAngle?: LandingAngle | null;
  }
): GeneratedLandingDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("أعاد الذكاء الاصطناعي مخططًا غير صالح. أعد المحاولة.");
  const draft = raw as Record<string, unknown>;
  const plan = getLandingSectionPlan(options.framework, options.length);
  const sections = draft.sections;
  if (!Array.isArray(sections) || sections.length !== plan.length)
    throw new Error("لم يطابق التوليد عدد الأقسام المطلوب. أعد المحاولة.");
  if (
    typeof draft.angle !== "string" ||
    !(LANDING_ANGLES as readonly string[]).includes(draft.angle)
  )
    throw new Error("الزاوية المرجعة غير معروفة. أعد المحاولة.");
  if (
    options.requestedAngle &&
    draft.angle !== options.requestedAngle
  )
    throw new Error("لم يلتزم التوليد بالزاوية التي اختارها التاجر. أعد المحاولة.");
  const awarenessLevel = draft.awarenessLevel;
  if (
    typeof awarenessLevel !== "number" ||
    !Number.isInteger(awarenessLevel) ||
    awarenessLevel < 1 ||
    awarenessLevel > 5
  )
    throw new Error("مستوى الوعي المرجّع غير صالح. أعد المحاولة.");
  const normalizedSections: GeneratedLandingSection[] = [];
  for (let index = 0; index < sections.length; index += 1) {
    const rawSection = sections[index];
    if (!rawSection || typeof rawSection !== "object" || Array.isArray(rawSection))
      throw new Error("أعاد الذكاء الاصطناعي مخططًا غير صالح. أعد المحاولة.");
    const section = rawSection as Record<string, unknown>;
    const expected = plan[index];
    if (
      typeof section.frameworkStage !== "string" ||
      !(LANDING_FRAMEWORK_STAGES as readonly string[]).includes(
        section.frameworkStage
      ) ||
      section.frameworkStage !== expected.frameworkStage
    )
      throw new Error(
        "مرحلة القسم لا تطابق إطار العمل المختار أو ترتيبه. أعد المحاولة."
      );
    if (
      typeof section.sectionType !== "string" ||
      section.sectionType.trim() !== expected.sectionType
    )
      throw new Error(
        "نوع القسم أو ترتيب الأقسام لا يطابق خطة الإطار والطول المختارين. أعد المحاولة."
      );
    if (
      typeof section.headline !== "string" ||
      !section.headline.trim() ||
      typeof section.visualBrief !== "string" ||
      !section.visualBrief.includes("صورة المنتج الأصلية")
    )
      throw new Error("لم يلتزم التوليد بحماية المنتج الأصلي. أعد المحاولة.");
    const isLast = index === sections.length - 1;
    normalizedSections.push({
      frameworkStage: section.frameworkStage as FrameworkStage,
      sectionType: expected.sectionType,
      eyebrow:
        typeof section.eyebrow === "string" && section.eyebrow.trim()
          ? section.eyebrow.trim()
          : null,
      headline: section.headline.trim(),
      body: typeof section.body === "string" ? section.body : "",
      bullets: Array.isArray(section.bullets)
        ? section.bullets.filter(
            (bullet): bullet is string => typeof bullet === "string"
          )
        : [],
      ctaLabel:
        typeof section.ctaLabel === "string" && section.ctaLabel.trim()
          ? section.ctaLabel.trim()
          : null,
      microCommitment: isLast
        ? normalizeMicroCommitment(section.microCommitment)
        : null,
      visualBrief: section.visualBrief,
    });
  }
  const designSystem = draft.designSystem;
  if (!designSystem || typeof designSystem !== "object" || Array.isArray(designSystem))
    throw new Error("أعاد الذكاء الاصطناعي مخططًا غير صالح. أعد المحاولة.");
  return {
    designSystem: designSystem as GeneratedLandingDraft["designSystem"],
    angle: draft.angle as LandingAngle,
    awarenessLevel: awarenessLevel as LandingAwarenessLevel,
    sections: normalizedSections,
  };
}

export async function generateLandingDraft({
  product,
  length,
  locale,
  notes,
  framework = "AIDA",
  angle,
}: {
  product: LandingGenerationProduct;
  length: LandingLength;
  locale: string;
  notes?: string;
  framework?: LandingFramework;
  angle?: LandingAngle | null;
}) {
  const signedImageUrls = await Promise.all(
    product.images
      .slice(0, 3)
      .map(async image =>
        image.url.startsWith("http")
          ? image.url
          : storageGetSignedUrl(image.storageKey)
      )
  );
  const imageReferences = signedImageUrls.map(url => ({
    type: "image_url" as const,
    image_url: { url, detail: "low" as const },
  }));
  const productData = JSON.stringify({
    title: product.title,
    description: product.description,
    type: product.productType,
    collection: product.collectionName,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    variants: product.variants.map(variant => ({
      color: variant.color,
      size: variant.size,
      price: variant.price,
      available: variant.available,
    })),
    imageCount: product.images.length,
  });
  const plan = getLandingSectionPlan(framework, length);
  const planText = planPromptText(plan);
  const priceContext = computeLandingPrice({
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    variants: product.variants.map(variant => ({
      label: [variant.color, variant.size].filter(Boolean).join(" / ") || "الخيار",
      price: variant.price,
    })),
    bundles: product.bundles ?? [],
  });
  const angleInstruction = angle
    ? `${angle} (${LANDING_ANGLE_LABELS[angle]}) — زاوية اختارها التاجر، التزم بها كما هي ولا تغيّرها ولا تخلطها بزاوية أخرى.`
    : "تلقائية — اختر الزاوية الأنسب من الزوايا الاثنتي عشرة، اعلنها في angle، والتزم بها في الصفحة كاملة.";
  const result = await invokeLLM({
    feature: "landing_ai",
    maxTokens: 6000,
    outputSchema,
    messages: [
      {
        role: "system",
        content: systemPromptForFeature(
          "landing_ai",
          "أنت Senior Conversion Copywriter وCreative Campaign Art Director لمتاجر عربية. أنشئ JSON فقط وفق المخطط المطلوب. اكتب بلغة المتجر المحددة وبنبرة محلية طبيعية. التزم بإطار العمل المختار (AIDA أو PAS أو BAB) وبخطة الأقسام وترتيبها ومراحلها ونوعها بالضبط كما طُلبت، وبزاوية واحدة من الزوايا الاثنتي عشرة ومستوى وعي من 1 إلى 5، واعلنهما في angle وawarenessLevel. زاوية واحدة تقود الصفحة كاملة. إذا اختار التاجر زاوية فأنت ملزم بها ولا تغيّرها. ممنوع اختراع أسعار أو خصومات أو مخزون أو مراجعات عملاء أو شهادات أو تقييمات أو ادعاءات غير موجودة في بيانات المنتج، وممنوع وعد بنتيجة غير مؤكدة أو سياسة استبدال أو ضمان أو توصيل غير مؤكدة، وممنوع مقارنة بمنافس مسمى بلا بيانات مؤكدة، وممنوع عنوان يعد بحاجة والنص ما يثبتهاش. كل عرض وسعر وزر عندو سبب حقيقي يبدا بـ«خاطر» أو ما يعادلها في اللغة المختارة. الندرة الحقيقية برك من مخزون أو عرض مؤكد؛ ممنوع العدّاد المزيف والاستعجال المخترع. اتبع قواعد المهارة المرفقة. المنتج في صورته الأصلية هو مصدر الحقيقة: لا تغيّر العبوة أو الشعار أو اللون أو النسب أو المادة. اجعل أزرار CTA متنوعة ومتعلقة بالمنتج والحافز المطروح في كل قسم، ولا تكرر نص «اطلب الآن» في كل الأزرار. في القسم الأخير فقط اكتب microCommitment حقيقيًا: سؤال قصير تفاعلي واحد بلهجة محلية قبل الطلب (مثل: «واش تحب المقاس M ولا L؟»، «الكمية: 1 ولا 2؟»، «اللون اللي يعجبك؟»، «كيف تحب تستلم؟») مع 2-4 خيارات قصيرة جدًا مستمدة من متغيرات المنتج الفعلية حين تتوفر، وctaLabel مخصص بعد الاختيار يخصّص زر التأكيد (مثل «أكّد طلبية مقاس L»). microCommitment يجب أن يكون null في كل الأقسام غير القسم الأخير، ولا يطلب بيانات شخصية، ولا يخترع خيارات غير موجودة في بيانات المنتج. visualBrief ليس وصف خلفية بسيطة؛ اكتب له Conceptual Product Mockup Scene شديد الإبداع، يحدد بوضوح البيئة، الفكرة، زاوية الكاميرا، المستوى/الدعامة، الضوء، الخامات، الحركة أو الدراما البصرية، والعناصر المحيطة، وعلاقته بزاوية البيع. يجب أن يكون كل قسم حملة مصغرة مختلفة فعليًا، لا تغير لون الخلفية فقط. لا تطلب نصًا داخل الصورة، واجعل المنتج واضحًا وغير محجوب. لا تكرر الرسالة أو البيئة بين الأقسام. اجعل النص قصيرًا ومباشرًا ومركزًا على التحويل."
        ),
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `اللغة/اللهجة: ${locale}\nبيانات المنتج الفعلية: ${productData}\n${priceContext.promptSection}\nإطار العمل المختار: ${framework} (${FRAMEWORK_LABELS[framework]})\nالطول المطلوب: ${length} (${plan.length} أقسام)\nخطة الأقسام الملزمة بالترتيب (sectionType/frameworkStage): ${planText}\nالزاوية: ${angleInstruction}\nمستوى الوعي: اختر من 1 إلى 5 حسب وعي زائر صفحة الهبوط بهذا المنتج والزاوية، واعلنه في awarenessLevel.\nتعليمات المالك الإضافية: ${notes?.trim() || "لا توجد"}\nلكل قسم اكتب visualBrief مفصلًا لمشهد إعلاني كامل مختلف يستعمل صورة المنتج الأصلية مرجعًا ويحذف خلفيتها المصدرية، مع فكرة تصويرية حقيقية لا مجرد gradient، ويوضح علاقته بالزاوية المختارة. يجب أن تتضمن العبارة «صورة المنتج الأصلية» وتمنع النصوص والعلامات الإضافية داخل الصورة.\nتنويع CTA: اجعل نص زر كل قسم مختلفًا ومرتبطًا بالمنتج والحافز، ولا تستعمل «اطلب الآن» في أكثر من قسم واحد.\nmicroCommitment: في القسم الأخير فقط املأ كائن microCommitment بسؤال تفاعلي قصير قبل الطلب مع 2-4 خيارات مشتقة من بيانات المتغيرات الفعلية أعلاه (مثل المقاس M/L أو اللون أو الكمية أو طريقة الاستلام) وctaLabel يُخصّص زر التأكيد بعد الاختيار. اجعل microCommitment مساويًا null في باقي الأقسام.`,
          },
          ...imageReferences,
        ],
      },
    ],
  });
  const raw = visibleContent(result.choices[0]?.message.content ?? "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("أعاد الذكاء الاصطناعي مخططًا غير صالح. أعد المحاولة.");
  }
  const draft = validateLandingDraft(parsed, {
    framework,
    length,
    requestedAngle: angle ?? null,
  });
  return {
    draft,
    model: result.model,
    usage: result.usage,
    referenceImageUrl: signedImageUrls[0],
  };
}

export type GeneratedLandingSceneSection = Omit<
  GeneratedLandingSection,
  "microCommitment"
>;

function imageMimeFromUrl(url: string): string {
  const ext = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase();
  if (ext === "webp") return "image/webp";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "avif") return "image/avif";
  return "image/png";
}

type SceneService = {
  key: string;
  labelEn: string;
  labelAr: string;
  direction: string;
};

function sceneServiceForSection(section: GeneratedLandingSceneSection): SceneService {
  const type = section.sectionType.trim().toLowerCase();
  const stage = section.frameworkStage;
  const service = (
    key: string,
    labelEn: string,
    labelAr: string,
    direction: string
  ): SceneService => ({ key, labelEn, labelAr, direction });
  if (type === "hero" || stage === "attention")
    return service(
      "attention",
      "Attention",
      "انتباه",
      "Product as the hero in the result environment implied by the headline, with a clear focal platform and no clutter."
    );
  if (type === "problem" || stage === "problem")
    return service(
      "problem",
      "Problem",
      "مشكلة",
      "Show the pain context without the product or with the product distant and understated; no exaggeration, humiliation, or fake emergency."
    );
  if (type === "agitate" || stage === "agitate")
    return service(
      "agitation",
      "Agitation",
      "تعميق الألم",
      "Show the tension and repetition of the problem in a calm, credible environment; no product claim yet."
    );
  if (type === "story")
    return service(
      "story",
      "Story scene",
      "قصة/مشهد",
      "Tell a specific moment of use or a believable scene tied to the product; no invented before/after claims."
    );
  if (
    type === "solution" ||
    type === "value" ||
    type === "benefits" ||
    stage === "solution"
  )
    return service(
      "solution",
      "Solution & benefits",
      "حل وفوائد",
      "Show the product in a natural use moment that demonstrates the benefit and ease."
    );
  if (type === "proof" || type === "comparison")
    return service(
      "proof",
      "Proof & comparison",
      "إثبات ومقارنة",
      "Use a close, honest detail or side-by-side context that supports proof; neutral background, no fake competitor or fabricated proof."
    );
  if (type === "objection")
    return service(
      "objection",
      "Objection & trust",
      "اعتراض وثقة",
      "Show a real service, preparation, or setting that communicates care and trust; no fake authority, certification, or people."
    );
  if (
    type === "price" ||
    type === "offer" ||
    type === "direct_offer" ||
    type === "bundle"
  )
    return service(
      "price",
      "Price & offer",
      "سعر وعرض",
      "Present the offer and options cleanly and truthfully; no artificial scarcity, counts, or elements implying quantity not supported."
    );
  if (type === "before") return service("before", "Before", "قبل", "Show the before state plainly without fabricated outcomes.");
  if (type === "after") return service("after", "After", "بعد", "Show the after state as a believable use or result, not an exaggerated transformation.");
  if (type === "bridge") return service("bridge", "Bridge", "الجسر", "Show a believable transition between before and after without exaggerated results.");
  if (type === "cta" || stage === "action")
    return service(
      "action",
      "Action",
      "فعل",
      "Keep the scene simple and clear: the product readable, calm background, one clear focal point."
    );
  return service(
    "general",
    "General campaign scene",
    "مشهد عام",
    "Keep the product clear and premium in a credible environment without implying unsupported outcomes."
  );
}

export async function generateLandingScenes({
  referenceImageUrl,
  sections,
  designSystem,
  storeId,
}: {
  referenceImageUrl: string;
  sections: GeneratedLandingSceneSection[];
  designSystem: GeneratedLandingDraft["designSystem"];
  storeId: number;
}) {
  const scenes: GeneratedLandingScene[] = [];
  for (let position = 0; position < sections.length; position += 1) {
    const section = sections[position];
    const sceneService = sceneServiceForSection(section);
    const prompt = `Edit the supplied product image into one complete, high-concept premium ecommerce campaign scene for a mobile Arabic landing page. This must look like an award-winning art-directed product photograph, never like a product cutout placed over a colored backdrop. First remove the ENTIRE original photo background and discard it completely. Recompose the same product naturally inside a genuinely new environment. Preserve exactly the recognizable product form, package silhouette, brand marks, printed typography, colors, materials, and proportions; never change, rebrand, reshape, or duplicate the product. Scene purpose: ${section.sectionType} / ${section.frameworkStage}. Scene service: ${sceneService.labelEn} (${sceneService.labelAr}). ${sceneService.direction} Creative brief: ${section.visualBrief}. Palette: primary ${designSystem.primaryColor}, secondary ${designSystem.secondaryColor}, accent ${designSystem.accentColor}; mood: ${designSystem.visualMood}. Use a distinct lens perspective, practical studio/cinematic lighting, spatial depth, authentic contact shadows, rich material contrast, atmospheric layers, and intentional premium styling. Portrait 4:5 composition. Reserve the TOP 38% of the frame as a clean, dark or softly textured IMAGE-ONLY negative-space headline zone: no product, no important props, and no busy detail in that top area. Place the complete product lower in the remaining frame, fully visible and not cropped, so HTML Arabic copy can sit above it without ever covering the product. Generate NO text, NO Arabic letters, NO English letters, NO prices, NO UI, NO borders, NO collage, NO source-photo rectangle, NO flat recolored original background, NO duplicate product, and NO remnants of the original source background. Product lock: preserve the exact product shape, color, label, logo, proportions, and piece count; never redraw, restyle, rewrap, add or remove parts, or invent faces. Hands only when the creative brief requires usage proof and the merchant notes allow it; otherwise no people. Keep the same palette, lighting, and mood across all scenes while varying the camera angle and context. Use a vertical composition with clean top negative space and do not imply a location, outcome, quantity, or size not supported by the source product. If the product image is weak, simplify the scene and invent no details that the product cannot show.`;
    const generated = await generateImage({
      prompt,
      storeId,
      originalImages: [
        { url: referenceImageUrl, mimeType: imageMimeFromUrl(referenceImageUrl) },
      ],
      quality: "medium",
    });
    if (!generated.url)
      throw new Error("تعذر إنشاء المشهد الإبداعي لأحد الأقسام.");
    scenes.push({ position, url: generated.url, prompt });
  }
  return scenes;
}
