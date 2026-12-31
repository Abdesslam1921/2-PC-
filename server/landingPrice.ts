import { computeOfferPricing } from "../shared/offers";

const round2 = (value: number) => Math.round(value * 100) / 100;

const toNumber = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const formatAmount = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");

export type LandingPriceOfferInput = {
  id?: number;
  name: string;
  kind?: "bundle" | "quantity";
  fixedPrice?: string | null;
  discountType?: "percent" | "amount" | null;
  discountValue?: string | number | null;
  freeDelivery?: boolean;
  items: Array<{ quantity: number; price: string | null; title?: string }>;
};

export type LandingPriceVariantInput = {
  label: string;
  price: string | null;
};

export type LandingPriceUsageInput = {
  durationMonths?: number | null;
  usageCount?: number | null;
};

export type LandingPriceInput = {
  price?: string | null;
  compareAtPrice?: string | null;
  variants?: LandingPriceVariantInput[];
  bundles?: LandingPriceOfferInput[];
  deliverySetting?: string | null;
  usage?: LandingPriceUsageInput | null;
};

export type LandingPriceLine = {
  kind:
    | "discount"
    | "difference"
    | "unitPrice"
    | "bundle"
    | "delivery"
    | "usage";
  label: string;
  value: string | null;
  detail: string | null;
};

export type LandingPriceContext = {
  available: boolean;
  missing: string[];
  allowedFrameworks: string[];
  excludedFrameworks: string[];
  lines: LandingPriceLine[];
  summary: {
    referencePrice: string | null;
    discountAmount: string | null;
    discountPercent: string | null;
    unitPrice: string | null;
    bundlePrices: Array<{ name: string; price: string; originalTotal: string }>;
    deliveryNote: string | null;
    usageCost: string | null;
  };
  forbiddenNotes: string[];
  promptSection: string;
};

export function computeLandingPrice(input: LandingPriceInput): LandingPriceContext {
  const missing: string[] = [];
  const forbiddenNotes: string[] = [];
  const lines: LandingPriceLine[] = [];
  const price = toNumber(input.price);
  const compareAt = toNumber(input.compareAtPrice);
  const delivery = input.deliverySetting?.trim() || null;

  if (price === null) missing.push("سعر المنتج");
  if (input.compareAtPrice && compareAt === null)
    missing.push("سعر المقارنة قابلة للقراءة");

  const allowedFrameworks: string[] = [];
  const excludedFrameworks: string[] = [];
  if (price === null) {
    excludedFrameworks.push("المقارنة المؤكدة", "سلم الخيارات", "الحزمة", "التوصيل مرة وحدة", "التفكيك", "تشريح القيمة");
  } else {
    allowedFrameworks.push("سلم الخيارات");
    if (compareAt !== null && compareAt > price) {
      const discountAmount = round2(compareAt - price);
      const discountPercent = round2((discountAmount / compareAt) * 100);
      allowedFrameworks.push("المقارنة المؤكدة");
      lines.push({
        kind: "discount",
        label: "فرق سعر المقارنة",
        value: formatAmount(discountAmount),
        detail: `${formatAmount(compareAt)} قدام ${formatAmount(price)} (${formatAmount(discountPercent)}%)`,
      });
      lines.push({
        kind: "discount",
        label: "نسبة الخصم",
        value: `${formatAmount(discountPercent)}%`,
        detail: `من سعر المقارنة ${formatAmount(compareAt)}`,
      });
    } else {
      excludedFrameworks.push("المقارنة المؤكدة");
      forbiddenNotes.push("سعر المقارنة غير مؤكد أو لا يفوق سعر المنتج، فلا يتعرض ولا تتحسب نسبة خصم.");
    }

    const validVariants = (input.variants ?? [])
      .map(variant => ({
        label: variant.label.trim(),
        price: toNumber(variant.price),
      }))
      .filter(variant => variant.label.length > 0 && variant.price !== null);
    if (validVariants.length > 1) {
      const unitPrices = validVariants.map(variant => variant.price as number);
      lines.push({
        kind: "unitPrice",
        label: "أسعار الوحدات",
        value: null,
        detail: validVariants
          .map(variant => `${variant.label}: ${formatAmount(variant.price as number)}`)
          .join(" · "),
      });
      lines.push({
        kind: "difference",
        label: "فرق أعلى وأدنى سعر وحدة",
        value: formatAmount(round2(Math.max(...unitPrices) - Math.min(...unitPrices))),
        detail: `من ${formatAmount(Math.min(...unitPrices))} إلى ${formatAmount(Math.max(...unitPrices))}`,
      });
    } else {
      lines.push({
        kind: "unitPrice",
        label: "سعر الوحدة",
        value: formatAmount(price),
        detail: "سعر المنتج الأساسي",
      });
    }
    if (input.bundles && input.bundles.length > 0) {
      const validBundles = input.bundles.filter(offer => {
        if (offer.kind === "quantity") {
          const fixed = toNumber(offer.fixedPrice);
          const sum = offer.items.reduce(
            (total, item) => total + (toNumber(item.price) ?? 0) * item.quantity,
            0
          );
          return fixed !== null && fixed > 0 && sum > 0;
        }
        const priced = offer.items.some(
          item => (toNumber(item.price) ?? 0) > 0
        );
        return priced && offer.items.length >= 2;
      });
      if (validBundles.length > 0) allowedFrameworks.push("الحزمة");
      for (const offer of input.bundles) {
        if (!validBundles.includes(offer)) {
          excludedFrameworks.push("الحزمة");
          forbiddenNotes.push(`حزمة «${offer.name}» ناقصة أو غير صالحة، فلا تظهر برفها.`);
          continue;
        }
        const pricing = computeOfferPricing(
          {
            kind: offer.kind ?? "bundle",
            fixedPrice: offer.fixedPrice ?? null,
            discountType: offer.discountType ?? null,
            discountValue: offer.discountValue ?? null,
            freeDelivery: Boolean(offer.freeDelivery),
          },
          offer.items
        );
        lines.push({
          kind: "bundle",
          label: `الحزمة: ${offer.name}`,
          value: formatAmount(pricing.bundlePrice),
          detail: `مجموع القطع ${formatAmount(pricing.originalTotal)} − خصم ${formatAmount(pricing.discountAmount)} (${formatAmount(pricing.savingPercent)}%)`,
        });
        allowedFrameworks.push(`تشريح الحزمة: ${offer.name}`);
      }
    } else {
      excludedFrameworks.push("الحزمة");
      forbiddenNotes.push("لا توجد حزمة أو عرض حزمة مؤكد في البيانات، فلا يظهر سعر حزمة ولا مجموع قطع.");
    }

    if (delivery !== null) {
      const deliveryValue = toNumber(delivery);
      if (deliveryValue !== null && deliveryValue > 0) {
        allowedFrameworks.push("التوصيل مرة وحدة");
        lines.push({
          kind: "delivery",
          label: "التوصيل",
          value: formatAmount(deliveryValue),
          detail: "الأسعار كاملة قدام توصيل وحدة",
        });
      } else if (/^free$/i.test(delivery) || delivery.toLowerCase() === "مجاني") {
        allowedFrameworks.push("التوصيل مرة وحدة");
        lines.push({
          kind: "delivery",
          label: "التوصيل",
          value: "مجاني",
          detail: "حسب إعداد التوصيل المعتمد",
        });
      } else {
        allowedFrameworks.push("التوصيل مرة وحدة");
        lines.push({
          kind: "delivery",
          label: "التوصيل",
          value: null,
          detail: delivery,
        });
      }
    } else {
      excludedFrameworks.push("التوصيل مرة وحدة");
      forbiddenNotes.push("لا يوجد إعداد توصيل مؤكد، فلا يقال «توصيل مجاني» ولا سعر توصيل.");
    }

    if (
      input.usage?.durationMonths != null &&
      input.usage.usageCount != null &&
      input.usage.durationMonths > 0 &&
      input.usage.usageCount > 0
    ) {
      const dayCost = round2(price / input.usage.durationMonths / input.usage.usageCount);
      allowedFrameworks.push("التفكيك");
      lines.push({
        kind: "usage",
        label: "كلفة الاستعمال الواحد",
        value: formatAmount(dayCost),
        detail: `${formatAmount(price)} ÷ ${input.usage.durationMonths} شهر ÷ ${input.usage.usageCount} استخدام`,
      });
    } else {
      excludedFrameworks.push("التفكيك");
      forbiddenNotes.push("مدة الاستعمال وعدد الاستعمالات غير مؤكدين، فلا تظهر كلفة نهار ولا كلفة استعمال.");
    }
  }

  const summary = {
    referencePrice: price === null ? null : formatAmount(price),
    discountAmount:
      lines.find(line => line.kind === "discount" && line.label === "فرق سعر المقارنة")?.value ??
      null,
    discountPercent:
      lines.find(line => line.kind === "discount" && line.label === "نسبة الخصم")?.value ??
      null,
    unitPrice:
      lines.find(line => line.kind === "unitPrice")?.value ??
      (price === null ? null : formatAmount(price)),
    bundlePrices: lines
      .filter(line => line.kind === "bundle")
      .map(line => ({
        name: line.label.replace(/^الحزمة: /, ""),
        price: line.value ?? "",
        originalTotal: line.detail?.split(" − ")[0].replace("مجموع القطع ", "") ?? "",
      })),
    deliveryNote:
      lines.find(line => line.kind === "delivery")?.value ??
      lines.find(line => line.kind === "delivery")?.detail ??
      null,
    usageCost: lines.find(line => line.kind === "usage")?.value ?? null,
  };

  const promptSection =
    price === null
      ? `سياق الميزان المحسوب قبل النموذج:\nالبيانات ناقصة: ${missing.join(" · ")}.\nلا تظهر أي سعر ولا نسبة خصم ولا سعر حزمة ولا توصيل ولا تفكيك، وما تخترع رقمًا. الممنوع على هذا المنتج: كل ما يعتمد على بيانات ناقصة.`
      : `سياق الميزان المحسوب قبل النموذج:\n- سعر المنتج: ${summary.referencePrice} دج.\n${lines.map(line => `- ${line.label}: ${line.value ?? line.detail ?? "غير متاح"}.`).join("\n")}\n- إطارات السعر المسموحة: ${allowedFrameworks.join(" · ")}.\n${excludedFrameworks.length ? `- ممنوعة هنا: ${excludedFrameworks.join(" · ")}.\n` : ""}${forbiddenNotes.map(note => `- ${note}`).join("\n")}\nأعطِ الإطار المختار وعلاه يناسب البيانات، واستعمل الأرقام المحسوبة حرفياً بلا إعادة حساب ولا تقريب يبدل السعر.`;

  return {
    available: price !== null && missing.length === 0,
    missing,
    allowedFrameworks: Array.from(new Set(allowedFrameworks)),
    excludedFrameworks: Array.from(new Set(excludedFrameworks)),
    lines,
    summary,
    forbiddenNotes,
    promptSection,
  };
}
