/**
 * Storefront template configuration contract (Phase 3).
 *
 * Structured, validated data only — no executable CSS/JS. Section settings are
 * safe primitives with a fixed key pattern. The active template is chosen by
 * `templateKey`; only its code is rendered on the storefront.
 */
import { z } from "zod";
import {
  recordNormalizationDrop,
  type StorefrontNormalizationReport,
} from "./normalization";
import {
  normalizeStorefrontThemeConfig,
  storefrontThemeConfigSchema,
} from "./themeSchema";

/** Templates supported by the engine. Extend as new templates are approved. */
export const STOREFRONT_TEMPLATE_KEYS = [
  "modern",
  "minimal",
  "bold",
  "boutique",
  "showcase",
  "luxury-minimal",
  "athletic-editorial",
  "tech-showcase",
] as const;
export type StorefrontTemplateKey = (typeof STOREFRONT_TEMPLATE_KEYS)[number];

export const STOREFRONT_SECTION_TYPES = [
  "announcement",
  "header",
  "hero",
  "categories",
  "featured_products",
  "product_grid",
  "promo",
  "benefits",
  "offers",
  "testimonials",
  "newsletter",
  "signature",
  "footer",
] as const;
export type StorefrontSectionType = (typeof STOREFRONT_SECTION_TYPES)[number];

const UNSAFE = /[;<>{}\\<>]|url\s*\(|expression\s*\(|@import|javascript:/i;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const CTA_ANCHOR = /^#[a-zA-Z0-9_-]{1,120}$/;
const CTA_RELATIVE_PATH = /^(?!\/\/)\/[^\s\u0000-\u001F\u007F\\<>{};]*$/;

/**
 * Strict allowlist for merchant-supplied CTA href values.
 * Allows only empty string, safe in-page anchors, single-slash internal paths,
 * and absolute `https://` URLs.
 */
export function isSafeCtaHref(raw: string): boolean {
  if (CONTROL_CHARS.test(raw)) return false;
  const trimmed = raw.trim();
  if (trimmed === "") return true;
  if (
    /\s/.test(trimmed) ||
    /[;<>{}\\]/.test(trimmed)
  ) {
    return false;
  }
  if (CTA_ANCHOR.test(trimmed)) return true;
  if (CTA_RELATIVE_PATH.test(trimmed)) return true;
  if (!/^https:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

const safeText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(v => !UNSAFE.test(v), "قيمة غير آمنة");
const SETTING_KEY = /^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/;

const COLOR_VALUE =
  /^(#[0-9a-fA-F]{3,8}|oklch\([^()]*\)|rgba?\([^()]*\)|hsla?\([^()]*\)|transparent|currentColor)$/;
const LENGTH_VALUE = /^\d{1,4}(\.\d+)?(px|deg)?$/;

/**
 * Per-section override keys and the shape each value must have. Values are safe
 * primitives (never free CSS) and anything unrecognised is rejected, so a
 * merchant can restyle a section without ever injecting arbitrary CSS.
 */
const SECTION_STYLE_VALUE_RULES: Record<
  string,
  "color" | "length" | "angle" | "enum"
> = {
  styleBg: "color",
  styleGradientFrom: "color",
  styleGradientTo: "color",
  styleText: "color",
  styleTextMuted: "color",
  styleBorderColor: "color",
  styleGradientAngle: "angle",
  styleBorderWidth: "length",
  styleRadius: "length",
  stylePadY: "length",
};
const STYLE_ENUM_VALUES: Record<string, string[]> = {
  styleBgMode: ["", "solid", "gradient"],
  styleFont: ["", "greatvibes", "cairo", "tajawal", "rubik"],
};

function isValidStyleValue(key: string, value: unknown): boolean {
  const rule = SECTION_STYLE_VALUE_RULES[key];
  if (rule === "color") return typeof value === "string" && COLOR_VALUE.test(value.trim());
  if (rule === "length" || rule === "angle") {
    if (typeof value === "number") return Number.isFinite(value) && value >= 0;
    return typeof value === "string" && LENGTH_VALUE.test(value.trim());
  }
  const allowed = STYLE_ENUM_VALUES[key];
  if (allowed) return typeof value === "string" && allowed.includes(value);
  return true;
}

/** Safe reason detail for an invalid setting value (never logs the value). */
function styleValueRuleName(key: string): string {
  const rule = SECTION_STYLE_VALUE_RULES[key];
  if (rule) return rule;
  if (STYLE_ENUM_VALUES[key]) return "enum";
  return "unknown";
}

/** Repeatable section item (category tiles, benefit cards, ...). */
export const storefrontSectionItemSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "معرّف عنصر غير صالح"),
  /** Primary text: category name / benefit title. */
  name: safeText(120),
  imageUrl: safeText(600).optional(),
  /** Optional mobile-specific image URL (e.g. hero slides). */
  mobileImageUrl: safeText(600).optional(),
  /** Secondary text (benefit description). */
  text: safeText(300).optional(),
  /** Background color of the item (category tile / benefit card). */
  bg: safeText(120).optional(),
  /** Icon key from the approved icon list. */
  icon: safeText(40).optional(),
  /** Optional call-to-action button label (e.g. hero slides). */
  ctaLabel: safeText(80).optional(),
  /** Optional call-to-action target URL/anchor (e.g. hero slides). */
  ctaHref: z
    .string()
    .refine(isSafeCtaHref, "رابط الزر غير آمن")
    .pipe(safeText(300))
    .optional(),
  /** Optional short badge label (e.g. hero slides). */
  badge: safeText(60).optional(),
});
export type StorefrontSectionItem = z.infer<typeof storefrontSectionItemSchema>;

export const storefrontSectionSchema = z
  .strictObject({
    id: z
      .string()
      .trim()
      .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "معرّف قسم غير صالح"),
    type: z.enum(STOREFRONT_SECTION_TYPES),
    enabled: z.boolean(),
    order: z.number().int().min(0).max(999),
    settings: z.record(
      z.string().regex(SETTING_KEY, "مفتاح إعداد غير صالح"),
      z.union([safeText(600), z.number().finite(), z.boolean()])
    ),
    /** Optional repeatable items (used by the Categories section). */
    items: z.array(storefrontSectionItemSchema).max(24).optional(),
  })
  .superRefine((section, ctx) => {
    for (const [key, value] of Object.entries(section.settings)) {
      if (!isValidStyleValue(key, value)) {
        ctx.addIssue({
          code: "custom",
          path: ["settings", key],
          message: `قيمة التنسيق غير صالحة للحقل ${key}.`,
        });
      }
    }
  });

export type StorefrontSection = z.infer<typeof storefrontSectionSchema>;

export const storefrontConfigSchema = z.strictObject({
  templateKey: z.enum(STOREFRONT_TEMPLATE_KEYS),
  theme: storefrontThemeConfigSchema.optional(),
  sections: z.array(storefrontSectionSchema).max(60),
});

export type StorefrontConfig = z.infer<typeof storefrontConfigSchema>;

export interface StorefrontValidationResult {
  ok: boolean;
  data?: StorefrontConfig;
  message?: string;
}

/** Validate (never throw) so a bad draft/version falls back safely. */
export function validateStorefrontConfig(
  input: unknown
): StorefrontValidationResult {
  const res = storefrontConfigSchema.safeParse(input);
  if (res.success) return { ok: true, data: res.data };
  return { ok: false, message: res.error.issues[0]?.message ?? "إعداد غير صالح." };
}

/** Top-level keys the current section schema understands. */
const SECTION_KEYS = ["id", "type", "enabled", "order", "items", "settings"];
/** Item keys the current repeatable-item schema understands. */
const ITEM_KEYS = [
  "id",
  "name",
  "imageUrl",
  "mobileImageUrl",
  "text",
  "bg",
  "icon",
  "ctaLabel",
  "ctaHref",
  "badge",
];
const SECTION_TYPE_SET = new Set<string>(STOREFRONT_SECTION_TYPES);

const isPrimitive = (value: unknown): value is string | number | boolean =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

/**
 * Normalize a STORED storefront config before strict validation.
 *
 * Published snapshots and drafts written by OLDER versions of the app can carry
 * fields that were since removed or renamed (unknown section/item keys, an
 * unknown `theme` group like `density`, an invalid per-section style value such
 * as `styleRadius: "large"`, or a section type we retired). Instead of rejecting
 * the whole snapshot and falling back blindly, this drops exactly the parts the
 * current contract no longer understands and keeps the rest. It never invents
 * values and never changes valid data, so a config that is already valid is
 * returned structurally identical.
 *
 * Use this only for STORED data (published versions, drafts). Merchant input
 * must still go through the strict `validateStorefrontConfig`.
 */
export function normalizeStorefrontConfig(
  input: unknown,
  report?: StorefrontNormalizationReport
): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  if ("theme" in src) {
    out.theme = normalizeStorefrontThemeConfig(src.theme, report);
  }

  if (Array.isArray(src.sections)) {
    out.sections = src.sections
      .map((raw, sectionIndex) => {
        const sectionPath = `sections[${sectionIndex}]`;
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
          recordNormalizationDrop(report, {
            path: sectionPath,
            key: String(sectionIndex),
            section: sectionPath,
            reason: "invalid-section-entry",
            detail: Array.isArray(raw) ? "array" : typeof raw,
          });
          return null;
        }
        const section = raw as Record<string, unknown>;
        const sectionLabel =
          typeof section.id === "string"
            ? section.id
            : typeof section.type === "string"
              ? section.type
              : sectionPath;
        // Drop unknown top-level section keys (removed/renamed fields).
        for (const key of Object.keys(section)) {
          if (SECTION_KEYS.includes(key)) continue;
          recordNormalizationDrop(report, {
            path: `${sectionPath}.${key}`,
            key,
            section: sectionLabel,
            reason: "unknown-section-key",
          });
        }
        const normalized: Record<string, unknown> = {};
        for (const key of SECTION_KEYS) {
          if (key in section) normalized[key] = section[key];
        }
        // A retired/unknown section type can only invalidate the whole config.
        if (
          typeof normalized.type === "string" &&
          !SECTION_TYPE_SET.has(normalized.type)
        ) {
          recordNormalizationDrop(report, {
            path: `${sectionPath}.type`,
            key: "type",
            section: sectionLabel,
            reason: "unknown-section-type",
            detail: normalized.type,
          });
          return null;
        }
        // Settings: keep only safe primitives with a valid key and value rule.
        if (
          normalized.settings &&
          typeof normalized.settings === "object" &&
          !Array.isArray(normalized.settings)
        ) {
          const kept: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(
            normalized.settings as Record<string, unknown>
          )) {
            if (!SETTING_KEY.test(key)) {
              recordNormalizationDrop(report, {
                path: `${sectionPath}.settings.${key}`,
                key,
                section: sectionLabel,
                reason: "invalid-setting-key",
              });
              continue;
            }
            if (!isPrimitive(value)) {
              recordNormalizationDrop(report, {
                path: `${sectionPath}.settings.${key}`,
                key,
                section: sectionLabel,
                reason: "non-primitive-setting-value",
                detail: Array.isArray(value) ? "array" : typeof value,
              });
              continue;
            }
            if (!isValidStyleValue(key, value)) {
              recordNormalizationDrop(report, {
                path: `${sectionPath}.settings.${key}`,
                key,
                section: sectionLabel,
                reason: "invalid-setting-value",
                detail: styleValueRuleName(key),
              });
              continue;
            }
            kept[key] = value;
          }
          normalized.settings = kept;
        }
        // Items: drop unknown item keys (retired item fields).
        if (Array.isArray(normalized.items)) {
          const items = normalized.items
            .map((itemRaw, itemIndex) => {
              const itemPath = `${sectionPath}.items[${itemIndex}]`;
              if (
                !itemRaw ||
                typeof itemRaw !== "object" ||
                Array.isArray(itemRaw)
              ) {
                recordNormalizationDrop(report, {
                  path: itemPath,
                  key: String(itemIndex),
                  section: sectionLabel,
                  reason: "invalid-item-entry",
                  detail: Array.isArray(itemRaw) ? "array" : typeof itemRaw,
                });
                return null;
              }
              const item = itemRaw as Record<string, unknown>;
              for (const key of Object.keys(item)) {
                if (ITEM_KEYS.includes(key)) continue;
                recordNormalizationDrop(report, {
                  path: `${itemPath}.${key}`,
                  key,
                  section: sectionLabel,
                  reason: "unknown-item-key",
                });
              }
              const kept: Record<string, unknown> = {};
              for (const key of ITEM_KEYS) {
                if (key in item) kept[key] = item[key];
              }
              if (
                "ctaHref" in kept &&
                (typeof kept.ctaHref !== "string" || !isSafeCtaHref(kept.ctaHref))
              ) {
                recordNormalizationDrop(report, {
                  path: `${itemPath}.ctaHref`,
                  key: "ctaHref",
                  section: sectionLabel,
                  reason: "invalid-item-cta-href",
                  detail:
                    typeof kept.ctaHref === "string"
                      ? "unsafe-url"
                      : typeof kept.ctaHref,
                });
                delete kept.ctaHref;
              }
              return kept;
            })
            .filter((item): item is Record<string, unknown> => item !== null);
          if (items.length) normalized.items = items;
          else delete normalized.items;
        }
        return normalized;
      })
      .filter(
        (section): section is Record<string, unknown> => section !== null
      );
  }

  return out;
}

/**
 * Validate a STORED storefront config: normalize first (drop fields the current
 * contract no longer understands), then apply the strict schema. Every dropped
 * value is appended to `report` when provided.
 */
export function validateStoredStorefrontConfig(
  input: unknown,
  report?: StorefrontNormalizationReport
): StorefrontValidationResult {
  return validateStorefrontConfig(normalizeStorefrontConfig(input, report));
}

/** Default Modern configuration — the one-click opt-in starting point. */
export const DEFAULT_MODERN_CONFIG: StorefrontConfig = {
  templateKey: "modern",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: true,
      order: 0,
      settings: {
        text: "توصيل لكل الولايات · الدفع عند الاستلام · إرجاع خلال 7 أيام",
        subtitle: "اطلب اليوم واستلم قريبًا",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: true, showCart: true, showAccount: true },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "وصل حديثًا",
        title: "أناقة عملية لكل يوم",
        subtitle:
          "تشكيلة مختارة بعناية، بأسعار مدروسة وتوصيل سريع إلى باب منزلك.",
        ctaLabel: "تسوق الآن",
      },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 3,
      settings: { title: "تسوق حسب الفئة", subtitle: "اختر ما يناسبك من مجموعاتنا" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 4,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "featured_products",
      type: "featured_products",
      enabled: true,
      order: 5,
      settings: { title: "منتجات مميزة", subtitle: "الأكثر طلبًا", limit: 8 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 6,
      settings: {
        title: "عرض الأسبوع: حتى 30% على المختارات",
        body: "لفترة محدودة — اكتشف القطع المميزة قبل نهاية العرض.",
        ctaLabel: "اكتشف العرض",
      },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: true,
      order: 7,
      settings: {},
      items: [
        { id: "benefit-delivery", name: "توصيل سريع", text: "لجميع الولايات.", icon: "truck" },
        { id: "benefit-cod", name: "دفع عند الاستلام", text: "افحص قبل الدفع.", icon: "banknote" },
        { id: "benefit-returns", name: "إرجاع 7 أيام", text: "استرجاع سهل.", icon: "return" },
        { id: "benefit-safe", name: "دفع آمن", text: "بياناتك محمية.", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: true,
      order: 8,
      settings: {
        title: "انضم إلى نشرتنا البريدية",
        subtitle: "عروض حصرية وتنبيهات المنتجات الجديدة.",
        ctaLabel: "اشترك",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 9,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: true,
      order: 10,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

/**
 * Default Minimal configuration — text-led hero, spacious rhythm, borderless
 * product grid, thin header and single-line footer. Structurally distinct from
 * Modern (not just a color change).
 */
export const DEFAULT_MINIMAL_CONFIG: StorefrontConfig = {
  templateKey: "minimal",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: true,
      order: 0,
      settings: {
        text: "توصيل لكل الولايات · الدفع عند الاستلام · إرجاع خلال 7 أيام",
        subtitle: "اطلب اليوم واستلم قريبًا",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: false, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "مجموعة 2026",
        title: "أساسيات مدروسة، بلا ضجيج.",
        subtitle:
          "قطع تُصمَّم لتبقى: خامات متينة، خطوط هادئة، وأسعار واضحة. تجربة شراء بلا تعقيد — من التصفح إلى باب منزلك.",
        ctaLabel: "تسوق المجموعة",
      },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 3,
      settings: { title: "تسوق حسب الفئة", subtitle: "اختر ما يناسبك من مجموعاتنا" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 4,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: { title: "المجموعة", subtitle: "", limit: 12 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 6,
      settings: {
        title: "خصم حتى 30% على مختارات الموسم",
        body: "تخفيضات هادئة على قطع مختارة — بلا فوضى، وبلا عدّاد ضغط.",
        ctaLabel: "اكتشف العرض",
      },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: true,
      order: 7,
      settings: {},
      items: [
        { id: "benefit-delivery", name: "توصيل سريع", text: "لجميع الولايات خلال 48–72 ساعة.", icon: "truck" },
        { id: "benefit-cod", name: "دفع عند الاستلام", text: "افحص طلبك قبل الدفع.", icon: "banknote" },
        { id: "benefit-returns", name: "إرجاع خلال 7 أيام", text: "استرجاع بسيط بلا تعقيد.", icon: "return" },
        { id: "benefit-safe", name: "دفع آمن", text: "بياناتك محمية دائمًا.", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: true,
      order: 8,
      settings: {
        title: "رسائل قليلة، بلا إزعاج.",
        subtitle: "إشعار واحد عند إصدار مجموعة جديدة.",
        ctaLabel: "اشترك",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 9,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: true,
      order: 10,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

/**
 * Default Bold configuration — compact rhythm, thick borders, dark full-bleed
 * hero with oversized type, high-density two-column product cards.
 */
export const DEFAULT_BOLD_CONFIG: StorefrontConfig = {
  templateKey: "bold",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: true,
      order: 0,
      settings: {
        text: "خصم يصل إلى 40% · توصيل 58 ولاية · الدفع عند الاستلام",
        subtitle: "اطلب اليوم واستلم قريبًا",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: false, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "عرض الأسبوع",
        title: "قوّتك في التفاصيل. تسوّق بجرأة.",
        subtitle:
          "قطع عالية الجودة بأسعار تنافسية — تصاميم جسورة، خامات متينة، وتوصيل سريع لكل الولايات.",
        ctaLabel: "تسوق المجموعة",
      },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 3,
      settings: { title: "تسوق حسب الفئة", subtitle: "اختر ما يناسبك من مجموعاتنا" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 4,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: { title: "الأكثر مبيعًا", subtitle: "", limit: 8 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 6,
      settings: {
        title: "يبدأ العرض الآن.",
        body: "حتى 40% على مختارات كاملة — الكمية محدودة، والطلب أسرع من الأمس.",
        ctaLabel: "اكتشف العروض",
      },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: true,
      order: 7,
      settings: {},
      items: [
        { id: "benefit-delivery", name: "توصيل 58 ولاية", text: "خلال 48–72 ساعة", icon: "truck" },
        { id: "benefit-cod", name: "دفع عند الاستلام", text: "افحص قبل الدفع", icon: "banknote" },
        { id: "benefit-returns", name: "إرجاع 7 أيام", text: "استرجاع سهل", icon: "return" },
        { id: "benefit-safe", name: "دفع آمن", text: "بيانات محمية", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: true,
      order: 8,
      settings: {
        title: "لا تفوّت العروض.",
        subtitle: "اشترك ليصلك كل جديد وأقوى التخفيضات أولًا بأول.",
        ctaLabel: "اشترك",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 9,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: true,
      order: 10,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

/**
 * Default Boutique configuration — warm cream + gold, split (text + framed
 * image) hero, elegant three-column framed cards.
 */
export const DEFAULT_BOUTIQUE_CONFIG: StorefrontConfig = {
  templateKey: "boutique",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: true,
      order: 0,
      settings: {
        text: "توصيل لكل الولايات ✦ الدفع عند الاستلام ✦ إرجاع خلال 7 أيام",
        subtitle: "اطلب اليوم واستلم قريبًا",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: false, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "مجموعة الفخامة",
        title: "تفاصيل تُروى بصمت.",
        subtitle:
          "قطع مختارة بعناية لمن يقدّر الهدوء والأناقة. خامات راقية، تشطيبات دقيقة، وتغليف يصنع اللحظة.",
        ctaLabel: "اكتشف المجموعة",
      },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 3,
      settings: { title: "تسوق حسب الفئة", subtitle: "اختر ما يناسبك من مجموعاتنا" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 4,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: { title: "قطع مختارة بعناية", subtitle: "المجموعة", limit: 9 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 6,
      settings: {
        title: "تغليف فاخر مجانًا لكل طلب",
        body: "نُرفق بطاقة مكتوبة بخط اليد مع كل قطعة مختارة — لأن الهدية تبدأ من التفاصيل.",
        ctaLabel: "اطلب الآن",
      },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: true,
      order: 7,
      settings: {},
      items: [
        { id: "benefit-delivery", name: "توصيل فاخر", text: "تغليف أنيق لكل الولايات.", icon: "truck" },
        { id: "benefit-cod", name: "دفع عند الاستلام", text: "افحص طلبك قبل الدفع.", icon: "banknote" },
        { id: "benefit-returns", name: "إرجاع خلال 7 أيام", text: "استرجاع هادئ بلا تعقيد.", icon: "return" },
        { id: "benefit-original", name: "خامات أصلية", text: "مصادر موثوقة وضمان جودة.", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: true,
      order: 8,
      settings: {
        title: "رسائل راقية فقط",
        subtitle: "إشعار واحد عند إصدار مجموعة جديدة.",
        ctaLabel: "اشترك",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 9,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: true,
      order: 10,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

/** Canonical default config per approved template. */
export const DEFAULT_SHOWCASE_CONFIG: StorefrontConfig = {
  templateKey: "showcase",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: false,
      order: 0,
      settings: {
        text: "مرحباً بكم في المتجر — الدفع عند الاستلام متاح",
        subtitle: "تصفح المنتجات المتوفرة الآن",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: true, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        title: "تشكيلة مختارة بعناية",
        subtitle: "",
        ctaLabel: "تسوّق الآن",
      },
      items: [
        {
          id: "hero-slide-1",
          badge: "جديد",
          name: "تشكيلة مختارة بعناية",
          text: "قطع متنوعة بجودة عالية تناسب احتياجاتك اليومية.",
          imageUrl: "/demo/showcase/hero-1-desktop.webp",
          mobileImageUrl: "/demo/showcase/hero-1-mobile.webp",
          ctaLabel: "تسوّق الآن",
          ctaHref: "#showcase-featured",
        },
        {
          id: "hero-slide-2",
          badge: "إضافات جديدة",
          name: "أبرز ما وصل للمتجر",
          text: "تصفح أحدث المنتجات المتوفرة الآن.",
          imageUrl: "/demo/showcase/hero-2-desktop.webp",
          mobileImageUrl: "/demo/showcase/hero-2-mobile.webp",
          ctaLabel: "اكتشف المزيد",
          ctaHref: "#showcase-grid",
        },
      ],
    },
    {
      id: "featured_products",
      type: "featured_products",
      enabled: true,
      order: 3,
      settings: {
        title: "وصل حديثاً",
        subtitle: "",
        limit: 6,
      },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 4,
      settings: {
        title: "اختيارات مميزة",
        body: "تصفح أبرز القطع المتوفرة في المتجر.",
        ctaLabel: "تصفح الآن",
        imageUrl: "/demo/showcase/hero-2-mobile.webp",
      },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: {
        title: "منتجاتنا",
        subtitle: "",
        limit: 8,
      },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 6,
      settings: { title: "تصفح حسب الفئة", subtitle: "" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 7,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: false,
      order: 8,
      settings: { title: "مزايا المتجر" },
      items: [
        { id: "benefit-delivery", name: "التوصيل", text: "حسب الولاية", icon: "truck" },
        { id: "benefit-cod", name: "الدفع عند الاستلام", text: "خلص كي توصلك السلعة", icon: "banknote" },
        { id: "benefit-returns", name: "الإرجاع", text: "وفق سياسة المتجر", icon: "return" },
        { id: "benefit-support", name: "تواصل مباشر", text: "لاستفسارات الطلب", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: false,
      order: 9,
      settings: {
        title: "اشترك ليصلك الجديد",
        subtitle: "",
        ctaLabel: "اشترك",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 10,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: false,
      order: 11,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

export const DEFAULT_LUXURY_MINIMAL_CONFIG: StorefrontConfig = {
  templateKey: "luxury-minimal",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: false,
      order: 0,
      settings: {
        text: "مرحباً بكم في المتجر",
        subtitle: "تصفح المنتجات المتوفرة الآن",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: true, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "إصدار مختار",
        title: "بساطة هادئة في كل تفصيل",
        subtitle: "قطع منتقاة بعناية بتصميم واضح وحضور متزن.",
        ctaLabel: "تصفّح المجموعة",
      },
      items: [
        {
          id: "hero-slide-1",
          badge: "إصدار مختار",
          name: "بساطة هادئة في كل تفصيل",
          text: "قطع منتقاة بعناية بتصميم واضح وحضور متزن.",
          imageUrl: "/demo/showcase/hero-1-desktop.webp",
          mobileImageUrl: "/demo/showcase/hero-1-mobile.webp",
          ctaLabel: "تصفّح المجموعة",
          ctaHref: "#luxury-grid",
        },
        {
          id: "hero-slide-2",
          badge: "مختارات المتجر",
          name: "أبرز ما وصل للمتجر",
          text: "تصفح أحدث المنتجات المتوفرة حالياً.",
          imageUrl: "/demo/showcase/hero-2-desktop.webp",
          mobileImageUrl: "/demo/showcase/hero-2-mobile.webp",
          ctaLabel: "استكشف المزيد",
          ctaHref: "#luxury-featured",
        },
      ],
    },
    {
      id: "featured_products",
      type: "featured_products",
      enabled: true,
      order: 3,
      settings: { title: "مختارات المتجر", subtitle: "", limit: 6 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 4,
      settings: {
        title: "اختيارات منتقاة",
        body: "تصفح أبرز القطع المتوفرة في المتجر.",
        ctaLabel: "استكشف المجموعة",
        imageUrl: "/demo/showcase/hero-2-mobile.webp",
      },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: { title: "المجموعة الكاملة", subtitle: "", limit: 12 },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 6,
      settings: { title: "الفئات", subtitle: "" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 7,
      settings: { title: "الباقات", subtitle: "" },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: false,
      order: 8,
      settings: { title: "مزايا المتجر" },
      items: [
        { id: "benefit-delivery", name: "التوصيل", text: "حسب الولاية", icon: "truck" },
        { id: "benefit-cod", name: "الدفع عند الاستلام", text: "متاح عند الطلب", icon: "banknote" },
        { id: "benefit-policy", name: "سياسة المتجر", text: "وفق الشروط المنشورة", icon: "return" },
        { id: "benefit-support", name: "تواصل مباشر", text: "لاستفسارات الطلب", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: false,
      order: 9,
      settings: { title: "", subtitle: "", ctaLabel: "" },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 10,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: false,
      order: 11,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

export const DEFAULT_ATHLETIC_EDITORIAL_CONFIG: StorefrontConfig = {
  templateKey: "athletic-editorial",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: false,
      order: 0,
      settings: {
        text: "توصيل لكل الولايات · الدفع عند الاستلام متاح",
        subtitle: "تصفح المنتجات المتوفرة الآن",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: { showSearch: true, showCart: true, showAccount: false },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "إصدار جديد",
        title: "حركة بلا حدود. أداء كل يوم.",
        subtitle: "قطع عملية بتصميم جريء وحضور متزن.",
        ctaLabel: "تسوّق الآن",
      },
      items: [
        {
          id: "hero-slide-1",
          badge: "إصدار جديد",
          name: "حركة بلا حدود. أداء كل يوم.",
          text: "قطع عملية بتصميم جريء وحضور متزن.",
          imageUrl: "/demo/athletic-editorial/hero-1-desktop.webp",
          mobileImageUrl: "/demo/athletic-editorial/hero-1-mobile.webp",
          ctaLabel: "تسوّق الآن",
          ctaHref: "#athletic-grid",
        },
        {
          id: "hero-slide-2",
          badge: "مختارات التدريب",
          name: "جهّز نفسك لكل جولة",
          text: "ملابس وإكسسوارات عملية بتفاصيل نظيفة.",
          imageUrl: "/demo/athletic-editorial/hero-2-desktop.webp",
          mobileImageUrl: "/demo/athletic-editorial/hero-2-mobile.webp",
          ctaLabel: "وصل حديثاً",
          ctaHref: "#athletic-featured",
        },
        {
          id: "hero-slide-3",
          badge: "قوة وثبات",
          name: "أدوات تدريب بلا تعقيد",
          text: "تصفح أبرز القطع المتوفرة حالياً في المتجر.",
          imageUrl: "/demo/athletic-editorial/hero-3-desktop.webp",
          mobileImageUrl: "/demo/athletic-editorial/hero-3-mobile.webp",
          ctaLabel: "استكشف الفئات",
          ctaHref: "#athletic-categories",
        },
      ],
    },
    {
      id: "featured_products",
      type: "featured_products",
      enabled: true,
      order: 3,
      settings: { title: "وصل حديثاً", subtitle: "", limit: 6 },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 4,
      settings: {
        title: "تصميم عملي لحركة أسرع",
        body: "تشكيلة مختارة تجمع بين البساطة والوضوح ليومياتك وتدريباتك.",
        ctaLabel: "اكتشف المختارات",
        imageUrl: "/demo/athletic-editorial/promo-editorial.webp",
      },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 5,
      settings: { title: "المجموعة الكاملة", subtitle: "", limit: 12 },
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 6,
      settings: { title: "تسوّق حسب الفئة", subtitle: "" },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 7,
      settings: { title: "الباقات", subtitle: "وفّر أكثر عند شراء الباقة" },
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: false,
      order: 8,
      settings: { title: "مزايا المتجر" },
      items: [
        { id: "benefit-delivery", name: "التوصيل", text: "حسب الولاية", icon: "truck" },
        { id: "benefit-cod", name: "الدفع عند الاستلام", text: "متاح عند الطلب", icon: "banknote" },
        { id: "benefit-policy", name: "سياسة المتجر", text: "وفق الشروط المنشورة", icon: "return" },
        { id: "benefit-support", name: "تواصل مباشر", text: "لاستفسارات الطلب", icon: "shield" },
      ],
    },
    {
      id: "newsletter",
      type: "newsletter",
      enabled: false,
      order: 9,
      settings: { title: "", subtitle: "", ctaLabel: "" },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 10,
      settings: {},
    },
    {
      id: "signature",
      type: "signature",
      enabled: false,
      order: 11,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

export const DEFAULT_TECH_SHOWCASE_CONFIG: StorefrontConfig = {
  templateKey: "tech-showcase",
  theme: {},
  sections: [
    {
      id: "announcement",
      type: "announcement",
      enabled: false,
      order: 0,
      settings: {
        text: "توصيل لكل الولايات • الدفع عند الاستلام متاح",
        subtitle: "تصفح الأجهزة المتوفرة الآن",
      },
    },
    {
      id: "header",
      type: "header",
      enabled: true,
      order: 1,
      settings: {
        showSearch: true,
        showCart: true,
        showAccount: false,
        previewDemo: true,
      },
    },
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 2,
      settings: {
        eyebrow: "تقنية وإلكترونيات",
        title: "أداء دقيق. تصميم عصري.",
        subtitle: "أجهزة وإكسسوارات تقنية مختارة بعناية للاستخدام اليومي، مع دفع عند الاستلام وتوصيل سريع.",
        ctaLabel: "استكشف الإصدارات",
      },
      items: [
        {
          id: "slide-1",
          badge: "الأكثر طلباً",
          name: "طاقة ذكية. شحن أسرع.",
          text: "قواعد شحن وبنوك طاقة بتصميم هندسي متين للاستخدام اليومي والسفر.",
          imageUrl: "/demo/tech-showcase/hero-3-desktop.webp",
          mobileImageUrl: "/demo/tech-showcase/hero-3-mobile.webp",
          ctaLabel: "تسوّق الآن",
          ctaHref: "#tech-featured",
        },
        {
          id: "slide-2",
          badge: "صوتيات",
          name: "صوت نقي بلا تشويش.",
          text: "سماعات لاسلكية بتصميم مريح وتفاصيل دقيقة لعزل الضوضاء اليومية.",
          imageUrl: "/demo/tech-showcase/hero-1-desktop.webp",
          mobileImageUrl: "/demo/tech-showcase/hero-1-mobile.webp",
          ctaLabel: "استكشف الصوتيات",
          ctaHref: "#tech-grid",
        },
        {
          id: "slide-3",
          badge: "ساعات ذكية",
          name: "أناقة تقنية على معصمك.",
          text: "تصميم معدني خفيف وشاشة واضحة لمتابعة يومك بسلاسة وهدوء.",
          imageUrl: "/demo/tech-showcase/hero-2-desktop.webp",
          mobileImageUrl: "/demo/tech-showcase/hero-2-mobile.webp",
          ctaLabel: "استكشف الساعات الذكية",
          ctaHref: "#tech-cat-wearables",
        },
      ],
    },
    {
      id: "benefits",
      type: "benefits",
      enabled: true,
      order: 3,
      settings: {
        title: "تجربة شراء تقنية واضحة",
        subtitle: "مزايا منظمة لتسوق آمن وسريع عند الاستلام",
      },
      items: [
        {
          id: "bento-1",
          name: "اختيار ذكي حسب احتياجك",
          text: "تشكيلة منظمة من الصوتيات والساعات الذكية وحلول الشحن وإكسسوارات المكتب ببطاقات واضحة.",
          icon: "sparkles",
          ctaLabel: "استكشف الأجهزة",
          ctaHref: "#tech-grid",
        },
        {
          id: "bento-2",
          name: "دفع عند الاستلام",
          text: "اطلب مباشرة وادفع نقداً عند استلام طلبك بكل اطمئنان.",
          icon: "banknote",
          ctaLabel: "عرض المختارات",
          ctaHref: "#tech-featured",
        },
        {
          id: "bento-3",
          name: "توصيل سريع للولايات",
          text: "خيارات التوصيل للمنزل أو للمكتب تُحسب تلقائياً حسب الولاية.",
          icon: "truck",
        },
        {
          id: "bento-4",
          name: "معاينة واضحة للخيارات",
          text: "قارن بين الألوان والسعات المتوفرة مباشرة داخل صفحة المنتج قبل تأكيد الطلب.",
          icon: "shield",
          ctaLabel: "تصفّح الفئات",
          ctaHref: "#tech-categories",
        },
      ],
    },
    {
      id: "categories",
      type: "categories",
      enabled: true,
      order: 4,
      settings: {
        title: "تسوّق حسب الفئة",
        subtitle: "وصول سريع إلى فئات التقنية والإكسسوارات",
      },
      items: [],
    },
    {
      id: "featured_products",
      type: "featured_products",
      enabled: true,
      order: 5,
      settings: {
        title: "أبرز الإصدارات",
        subtitle: "مختاراتنا التقنية المميزة",
        limit: 6,
      },
    },
    {
      id: "promo",
      type: "promo",
      enabled: true,
      order: 6,
      settings: {
        title: "مكتبك اليومي بأناقة تقنية متكاملة",
        body: "إكسسوارات عملية متناسقة تجمع بين جودة التصنيع وسهولة الاستخدام اليومي في المنزل أو العمل.",
        imageUrl: "/demo/tech-showcase/promo-tech.webp",
        ctaLabel: "استكشف المجموعة",
      },
    },
    {
      id: "product_grid",
      type: "product_grid",
      enabled: true,
      order: 7,
      settings: {
        title: "كل الأجهزة والإكسسوارات",
        subtitle: "تصفّح القائمة الكاملة واختر ما يناسب يومك",
      },
    },
    {
      id: "offers",
      type: "offers",
      enabled: true,
      order: 8,
      settings: {
        title: "الباقات والعروض",
        subtitle: "وفّر أكثر عند اختيار باقة متكاملة",
      },
    },
    {
      id: "footer",
      type: "footer",
      enabled: true,
      order: 9,
      settings: {
        text: "أجهزة وإكسسوارات تقنية للاستخدام اليومي مع الدفع عند الاستلام.",
      },
    },
    {
      id: "signature",
      type: "signature",
      enabled: false,
      order: 10,
      settings: { text: "", subtitle: "", font: "greatvibes" },
    },
  ],
};

export const TEMPLATE_DEFAULT_CONFIGS: Record<string, StorefrontConfig> = {
  modern: DEFAULT_MODERN_CONFIG,
  minimal: DEFAULT_MINIMAL_CONFIG,
  bold: DEFAULT_BOLD_CONFIG,
  boutique: DEFAULT_BOUTIQUE_CONFIG,
  showcase: DEFAULT_SHOWCASE_CONFIG,
  "luxury-minimal": DEFAULT_LUXURY_MINIMAL_CONFIG,
  "athletic-editorial": DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
  "tech-showcase": DEFAULT_TECH_SHOWCASE_CONFIG,
};

/** Default config of a template, or null for an unknown/legacy key. */
export function templateDefaultConfig(
  templateKey: string | null | undefined
): StorefrontConfig | null {
  if (!templateKey) return null;
  return TEMPLATE_DEFAULT_CONFIGS[templateKey] ?? null;
}

/**
 * Whether the storefront cart (header icon + add-to-cart buttons) is enabled.
 * Reads the existing `header.settings.showCart` field and defaults to `true`
 * so existing stores keep their current behavior without a migration.
 */
export function isStorefrontCartEnabled(
  config?: Pick<StorefrontConfig, "sections"> | null
): boolean {
  const header = config?.sections?.find(section => section.type === "header");
  return header?.settings?.showCart !== false;
}

/**
 * Whether merchant preview demo content is enabled for Luxury Minimal.
 * Reads `header.settings.previewDemo` and defaults to `true` when omitted.
 * Public storefronts ALWAYS pass `allowDemo={false}`, so this flag can never
 * expose demo content to public visitors.
 */
export function isStorefrontPreviewDemoEnabled(
  config?: Pick<StorefrontConfig, "sections"> | null
): boolean {
  const header = config?.sections?.find(section => section.type === "header");
  return header?.settings?.previewDemo !== false;
}

/** Default section of a template matching a section id (or its type). */
export function templateDefaultSection(
  templateKey: string | null | undefined,
  section: { id: string; type: string }
): StorefrontSection | null {
  const config = templateDefaultConfig(templateKey);
  if (!config) return null;
  return (
    config.sections.find(s => s.id === section.id) ??
    config.sections.find(s => s.type === section.type) ??
    null
  );
}

/**
 * Make sure the storefront has a "الباقات" (offers) section.
 *
 * Called at publish time when the merchant already has active bundles but the
 * config predates the section (older drafts / published versions). It is
 * inserted right before the footer and the orders are renumbered, so nothing
 * else shifts. Templates render the section only when an active bundle exists.
 */
const PRODUCT_GRID_TYPES = ["featured_products", "product_grid"];

export function ensureOffersSection(config: StorefrontConfig): StorefrontConfig {
  const offers = config.sections.find(section => section.type === "offers");
  const currentIndex = config.sections.findIndex(
    section => section.type === "offers"
  );
  // The merchant asked for the packs section DIRECTLY below the products grid.
  const withoutOffers = config.sections.filter(
    section => section.type !== "offers"
  );
  const productIndex = withoutOffers.findIndex(section =>
    PRODUCT_GRID_TYPES.includes(section.type)
  );
  const footerIndex = withoutOffers.findIndex(
    section => section.type === "footer"
  );
  const target =
    productIndex >= 0
      ? productIndex + 1
      : footerIndex >= 0
        ? footerIndex
        : withoutOffers.length;
  if (offers && currentIndex === target) return config;
  const section: StorefrontSection = offers ?? {
    id: "offers",
    type: "offers",
    enabled: true,
    order: 0,
    settings: {
      title: "الباقات",
      subtitle: "وفّر أكثر عند شراء الباقة",
    },
  };
  withoutOffers.splice(target, 0, section);
  return {
    ...config,
    sections: withoutOffers.map((item, index) => ({ ...item, order: index })),
  };
}
