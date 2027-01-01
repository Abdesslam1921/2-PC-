import { computeLandingPrice } from "./landingPrice";
import { getLandingSectionPlan } from "./landingGeneration";
import type { LandingFramework, LandingLength } from "./landingGeneration";

export type QualitySection = {
  id: number;
  frameworkStage?: string | null;
  aidaStage?: string | null;
  sectionType: string;
  eyebrow?: string | null;
  headline?: string | null;
  body?: string | null;
  bullets?: unknown;
  ctaLabel?: string | null;
  microCommitment?: unknown;
  microCommitmentJson?: string | null;
};

export type QualityAsset = {
  id: number;
  landingSectionId?: number | null;
  kind?: string | null;
  sourceUrl?: string | null;
};

export type QualityPage = {
  id: number;
  framework: string;
  pageLength: string;
  sections: QualitySection[];
  assets?: QualityAsset[];
  settingsJson?: string | null;
};

export type QualityProduct = {
  price?: string | null;
  compareAtPrice?: string | null;
  variants?: Array<{
    color?: string | null;
    size?: string | null;
    price?: string | null;
  }>;
  bundles?: Array<{
    name: string;
    kind?: "bundle" | "quantity";
    fixedPrice?: string | null;
    discountType?: "percent" | "amount" | null;
    discountValue?: string | number | null;
    freeDelivery?: boolean;
    items: Array<{ quantity: number; price?: string | null }>;
  }>;
};

export type QualitySettings = {
  delivery?: string | null;
  payment?: string;
};

export type QualityNote = {
  sectionId: number | null;
  field: string;
  reason: string;
  severity: "stop" | "fix";
};

export type QualityResult = {
  decision: "publish" | "fix" | "stop";
  checks: Array<{ id: string; passed: boolean; note: string }>;
  notes: QualityNote[];
  summary: string;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const toNumber = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeNumber = (value: string) =>
  Number(value.replace(/\s/g, "").replace(",", "."));

const isFreeDelivery = (delivery?: string | null) =>
  Boolean(
    delivery &&
      (/^(free|مجاني)$/i.test(delivery.trim()) ||
        delivery.toLowerCase().includes("مجاني"))
  );

const visibleText = (section: QualitySection) =>
  [
    section.headline ?? "",
    section.body ?? "",
    Array.isArray(section.bullets) ? section.bullets.join("\n") : "",
    section.ctaLabel ?? "",
  ].join("\n");

const microValue = (section: QualitySection) => {
  if (section.microCommitment !== undefined)
    return section.microCommitment ?? null;
  if (section.microCommitmentJson) {
    try {
      const parsed = JSON.parse(section.microCommitmentJson);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return "invalid";
    }
  }
  return null;
};

const extractNumbers = (text: string, suffix: string) =>
  Array.from(text.matchAll(new RegExp(`(\\d[\\d\\s]*(?:[.,]\\d+)?)\\s*${suffix}`, "gi")).map(
    match => normalizeNumber(match[1])
  ));

const extractPercentages = (text: string) =>
  Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)).map(match =>
    normalizeNumber(match[1])
  );

const allowedNumbers = (priceContext: ReturnType<typeof computeLandingPrice>) => {
  const values = new Set<number>();
  const add = (value: string | number | null | undefined) => {
    const number = toNumber(value);
    if (number !== null && number >= 0) values.add(round2(number));
  };
  add(priceContext.summary.referencePrice);
  add(priceContext.summary.discountAmount);
  add(priceContext.summary.discountPercent);
  add(priceContext.summary.unitPrice);
  priceContext.summary.bundlePrices.forEach(bundle => {
    add(bundle.price);
    add(bundle.originalTotal);
  });
  add(priceContext.summary.deliveryNote);
  add(priceContext.summary.usageCost);
  priceContext.lines.forEach(line => {
    add(line.value);
    if (line.detail) {
      extractNumbers(line.detail, "(?:دج|د\\.?ج|DZD|DA)").forEach(add);
      extractPercentages(line.detail).forEach(add);
    }
  });
  return values;
};

export function evaluateLandingPage({
  page,
  product,
  bundles = [],
  settings,
}: {
  page: QualityPage;
  product: QualityProduct;
  bundles?: QualityProduct["bundles"];
  settings?: QualitySettings;
}): QualityResult {
  const notes: QualityNote[] = [];
  const checks: QualityResult["checks"] = [];
  const addCheck = (id: string, passed: boolean, note: string) =>
    checks.push({ id, passed, note });
  const note = (
    severity: QualityNote["severity"],
    sectionId: number | null,
    field: string,
    reason: string
  ) => notes.push({ sectionId, field, reason, severity });

  const length =
    page.pageLength === "short" || page.pageLength === "medium"
      ? page.pageLength
      : page.pageLength === "long"
        ? "long"
        : null;
  const framework = page.framework;
  let plan: ReturnType<typeof getLandingSectionPlan> | null = null;
  if (
    framework === "AIDA" ||
    framework === "PAS" ||
    framework === "BAB"
  ) {
    if (length) plan = getLandingSectionPlan(framework as LandingFramework, length);
  }
  addCheck(
    "plan",
    Boolean(plan),
    plan
      ? "خطة الأقسام مطابقة للإطار والطول."
      : "إطار غير معروف أو طول غير صالح."
  );
  if (plan) {
    const mismatches: QualityNote[] = [];
    page.sections.forEach((section, index) => {
      const expected = plan[index];
      if (!expected) {
        note("stop", section.id, "plan", "عدد الأقسام أكثر من الخطة المطلوبة.");
        return;
      }
      const stage = section.frameworkStage ?? section.aidaStage ?? "";
      if (section.sectionType !== expected.sectionType || stage !== expected.frameworkStage) {
        note(
          "fix",
          section.id,
          "plan",
          `القسم يجب أن يكون ${expected.sectionType}/${expected.frameworkStage} وفق الخطة.`
        );
      }
    });
    if (page.sections.length !== plan.length) {
      note(
        "fix",
        null,
        "plan",
        `عدد الأقسام ${page.sections.length} لا يطابق الطول المطلوب ${plan.length}.`
      );
    }
    addCheck(
      "plan",
      page.sections.length === plan.length && mismatches.length === 0,
      plan
        ? `الأقسام ${page.sections.length} مطابقة للخطة.`
        : "الخطة غير صالحة."
    );
  }

  const parsedSettings = (() => {
    if (!page.settingsJson) return settings ?? {};
    try {
      return { ...(settings ?? {}), ...JSON.parse(page.settingsJson) };
    } catch {
      return settings ?? {};
    }
  })();
  const priceContext = computeLandingPrice({
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    variants: (product.variants ?? []).map(variant => ({
      label: [variant.color, variant.size].filter(Boolean).join(" / ") || "الخيار",
      price: variant.price ?? null,
    })),
    bundles: (bundles ?? []).map(bundle => ({
      name: bundle.name,
      kind: bundle.kind,
      fixedPrice: bundle.fixedPrice,
      discountType: bundle.discountType,
      discountValue: bundle.discountValue,
      freeDelivery: bundle.freeDelivery,
      items: bundle.items.map(item => ({ quantity: item.quantity, price: item.price ?? null })),
    })),
    deliverySetting: parsedSettings.delivery ?? null,
  });
  const allowed = allowedNumbers(priceContext);
  const priceNotes: QualityNote[] = [];
  page.sections.forEach(section => {
    const text = visibleText(section);
    const priceNumbers = extractNumbers(text, "(?:دج|د\\.?ج|DZD|DA)");
    const percentages = extractPercentages(text);
    priceNumbers.forEach(value => {
      if (!allowed.has(round2(value))) {
        priceNotes.push({
          sectionId: section.id,
          field: "price",
          reason: `الرقم ${value} دج لا يطابق بيانات المنتج أو حساب الميزان.`,
          severity: "stop",
        });
      }
    });
    percentages.forEach(value => {
      if (value > 100) return;
      if (!allowed.has(round2(value)) && !/(?:نسبة|٪)/.test(text)) return;
      if (!allowed.has(round2(value))) {
        priceNotes.push({
          sectionId: section.id,
          field: "percent",
          reason: `النسبة ${value}% لا تطابق حساب الميزان.`,
          severity: "stop",
        });
      }
    });
    if (/(?:خصم|تخفيض)/i.test(text)) {
      if (toNumber(product.compareAtPrice) === null ||
          (toNumber(product.compareAtPrice) ?? 0) <= (toNumber(product.price) ?? 0)) {
        priceNotes.push({
          sectionId: section.id,
          field: "discount",
          reason: "ذكر الخصم دون سعر مقارنة مؤكد يفوق سعر المنتج.",
          severity: "stop",
        });
      }
    }
    if (/(?:حزمة|طقم|تركيبة)/i.test(text)) {
      const bundlePrices = priceContext.summary.bundlePrices.map(bundle =>
        round2(toNumber(bundle.price) ?? 0)
      );
      const mentioned = priceNumbers.filter(value => bundlePrices.includes(round2(value)));
      if (bundlePrices.length === 0 && priceNumbers.length > 0) {
        priceNotes.push({
          sectionId: section.id,
          field: "bundle",
          reason: "ذكر حزمة بسعر دون وجود حزمة مؤكدة في البيانات.",
          severity: "stop",
        });
      } else if (bundlePrices.length > 0 && priceNumbers.length > 0 && mentioned.length === 0) {
        priceNotes.push({
          sectionId: section.id,
          field: "bundle",
          reason: "ذكر حزمة بسعر لا يطابق سعر الحزمة المحسوب.",
          severity: "stop",
        });
      }
    }
  });
  if (priceNotes.length > 0) notes.push(...priceNotes);
  addCheck(
    "prices",
    priceNotes.length === 0,
    priceNotes.length === 0
      ? "كل الأسعار والنسب تطابق بيانات المنتج أو حساب الميزان."
      : "يوجد سعر أو نسبة لا تطابق البيانات."
  );

  const forbidden = /(?:الأرخص|مضمون مئة بالمئة|بقات قطعة وحدة|عدّاد|الأفضل على الإطلاق|ثوري|سحري|يغير حياتك)/;
  const forbiddenNotes = page.sections.flatMap(section => {
    const text = visibleText(section);
    return forbidden.test(text)
      ? [
          {
            sectionId: section.id,
            field: "forbidden",
            reason: "عبارة ممنوعة أو ادعاء مطلق بلا دليل.",
            severity: "stop" as const,
          },
        ]
      : [];
  });
  notes.push(...forbiddenNotes);
  addCheck(
    "forbidden",
    forbiddenNotes.length === 0,
    forbiddenNotes.length === 0 ? "لا توجد عبارات ممنوعة." : "توجد عبارة ممنوعة."
  );

  const freeDelivery = isFreeDelivery(parsedSettings.delivery);
  const deliveryNotes: QualityNote[] = [];
  page.sections.forEach(section => {
    const text = visibleText(section);
    if (!freeDelivery && /توصيل مجاني|مجاني/.test(text)) {
      deliveryNotes.push({
        sectionId: section.id,
        field: "delivery",
        reason: "الإعداد لا يقول توصيل مجاني، فلا يظهر توصيل مجاني.",
        severity: "stop",
      });
    }
  });
  notes.push(...deliveryNotes);
  addCheck(
    "delivery",
    deliveryNotes.length === 0,
    deliveryNotes.length === 0
      ? "التوصيل متوافق مع الإعداد."
      : "التوصيل لا يطابق الإعداد."
  );

  page.sections.forEach(section => {
    if (!section.headline?.trim())
      note("fix", section.id, "headline", "العنوان فارغ.");
    if (!section.body?.trim())
      note("fix", section.id, "body", "النص فارغ.");
    if (!section.ctaLabel?.trim())
      note("fix", section.id, "ctaLabel", "زر القسم فارغ.");
    const micro = microValue(section);
    const isLast = page.sections[page.sections.length - 1]?.id === section.id;
    if (isLast && !micro) note("fix", section.id, "microCommitment", "التزام صغير مطلوب في القسم الأخير.");
    if (!isLast && micro) note("fix", section.id, "microCommitment", "التزام صغير مسموح في القسم الأخير فقط.");
  });
  const images = page.assets ?? [];
  page.sections.forEach(section => {
    const hasImage = images.some(
      asset => asset.landingSectionId === section.id && Boolean(asset.sourceUrl)
    );
    if (!hasImage)
      note("fix", section.id, "image", "لا توجد صورة مشهدية مرتبطة بالقسم.");
  });
  const emptyNotes = notes.filter(
    item => item.severity === "fix" && ["headline", "body", "ctaLabel", "microCommitment", "image"].includes(item.field)
  );
  addCheck(
    "fields",
    emptyNotes.length === 0,
    emptyNotes.length === 0
      ? "كل قسم له عنوان ونص وزر وتزام صغير مناسب وصورة."
      : "توجد حقول فارغة أو صورة ناقصة."
  );

  const stopNotes = notes.filter(item => item.severity === "stop");
  const fixNotes = notes.filter(item => item.severity === "fix");
  const decision = stopNotes.length > 0 ? "stop" : fixNotes.length > 0 ? "fix" : "publish";
  return {
    decision,
    checks,
    notes,
    summary:
      decision === "publish"
        ? "فحوصات الكود ناجحة. النشر مسموح."
        : stopNotes.length > 0
          ? `توقف عند ${stopNotes.length} ملاحظة تمنع النشر.`
          : `تصلح عند ${fixNotes.length} ملاحظة محددة قبل النشر.`,
  };
}
