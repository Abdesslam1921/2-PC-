import { describe, expect, it } from "vitest";
import {
  DEFAULT_BOLD_CONFIG,
  DEFAULT_BOUTIQUE_CONFIG,
  DEFAULT_LUXURY_MINIMAL_CONFIG,
  DEFAULT_MINIMAL_CONFIG,
  DEFAULT_MODERN_CONFIG,
  DEFAULT_SHOWCASE_CONFIG,
  isSafeCtaHref,
  storefrontConfigSchema,
  validateStorefrontConfig,
  validateStoredStorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import type { StorefrontNormalizationReport } from "@shared/storefront/normalization";

describe("storefront config schema", () => {
  it("accepts the default Modern config", () => {
    const result = validateStorefrontConfig(DEFAULT_MODERN_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("modern");
    expect(result.data?.sections.length).toBeGreaterThan(0);
  });

  it("accepts the default Minimal config", () => {
    const result = validateStorefrontConfig(DEFAULT_MINIMAL_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("minimal");
    expect(result.data?.sections.some(s => s.type === "product_grid")).toBe(true);
  });

  it("accepts the default Bold config", () => {
    const result = validateStorefrontConfig(DEFAULT_BOLD_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("bold");
    expect(result.data?.sections.length).toBeGreaterThan(0);
  });

  it("accepts the default Boutique config", () => {
    const result = validateStorefrontConfig(DEFAULT_BOUTIQUE_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("boutique");
    expect(result.data?.sections.length).toBeGreaterThan(0);
  });

  it("accepts the default Showcase config", () => {
    const result = validateStorefrontConfig(DEFAULT_SHOWCASE_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("showcase");
    expect(result.data?.sections.some(s => s.type === "featured_products")).toBe(true);
    expect(result.data?.sections.some(s => s.type === "product_grid")).toBe(true);
  });

  it("accepts the default Luxury Minimal config with honest neutral defaults", () => {
    const result = validateStorefrontConfig(DEFAULT_LUXURY_MINIMAL_CONFIG);
    expect(result.ok).toBe(true);
    expect(result.data?.templateKey).toBe("luxury-minimal");
    expect(result.data?.sections.find(s => s.type === "categories")?.items ?? []).toEqual([]);
    expect(result.data?.sections.find(s => s.type === "newsletter")?.enabled).toBe(false);
    expect(result.data?.sections.find(s => s.type === "benefits")?.enabled).toBe(false);
    const serialized = JSON.stringify(DEFAULT_LUXURY_MINIMAL_CONFIG);
    expect(serialized).not.toMatch(/(عطور|عطر|\d+\s*مل|ضمان|إرجاع|توصيل سريع|58 ولاية)/);
  });

  it("rejects an unknown section type", () => {
    const bad = {
      ...DEFAULT_MODERN_CONFIG,
      sections: [
        { id: "x", type: "evil", enabled: true, order: 0, settings: {} },
      ],
    };
    expect(storefrontConfigSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects unsafe setting values (CSS/JS injection)", () => {
    const bad = {
      ...DEFAULT_MODERN_CONFIG,
      sections: [
        {
          id: "hero",
          type: "hero",
          enabled: true,
          order: 0,
          settings: { title: "a; background:url(http://evil)" },
        },
      ],
    };
    expect(storefrontConfigSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects unknown top-level keys and bad section ids", () => {
    expect(
      storefrontConfigSchema.safeParse({ ...DEFAULT_MODERN_CONFIG, extra: 1 })
        .success
    ).toBe(false);
    const badId = {
      ...DEFAULT_MODERN_CONFIG,
      sections: [
        { id: "Bad Id!", type: "hero", enabled: true, order: 0, settings: {} },
      ],
    };
    expect(storefrontConfigSchema.safeParse(badId).success).toBe(false);
  });
});

describe("isSafeCtaHref & ctaHref schema enforcement", () => {
  const rejected = [
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "java\tscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "http://example.com",
    "//evil.com/phish",
    "file:///etc/passwd",
    "blob:https://example.com/uuid",
    "https:example.com",
    "/\\evil.com",
    "\\/evil.com",
    "   //evil.com",
    "\t//evil.com",
    "\n//evil.com",
    "\r\n//evil.com",
    "\u0000//evil.com",
    "\u0001//evil.com",
    "\u001f//evil.com",
    "/\u0000/evil.com",
    "\u00a0//evil.com",
    "///evil.com",
    "\t/store",
  ];

  const accepted = [
    "",
    "#showcase-grid",
    "/store/category/shoes",
    "/p/12",
    "https://example.com/offer?ref=1",
  ];

  it.each(rejected)("rejects unsafe ctaHref: %j", href => {
    expect(isSafeCtaHref(href)).toBe(false);
    const bad = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.id === "hero"
          ? {
              ...s,
              items: [
                {
                  id: "slide-1",
                  name: "عنوان",
                  ctaHref: href,
                },
              ],
            }
          : s
      ),
    };
    expect(validateStorefrontConfig(bad).ok).toBe(false);
  });

  it.each(accepted)("accepts safe ctaHref: %j", href => {
    expect(isSafeCtaHref(href)).toBe(true);
    const good = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.id === "hero"
          ? {
              ...s,
              items: [
                {
                  id: "slide-1",
                  name: "عنوان",
                  ctaHref: href,
                },
              ],
            }
          : s
      ),
    };
    expect(validateStorefrontConfig(good).ok).toBe(true);
  });

  it("stored normalization drops invalid ctaHref while preserving the rest of the slide", () => {
    const report: StorefrontNormalizationReport = [];
    const stored = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.id === "hero"
          ? {
              ...s,
              items: [
                {
                  id: "slide-1",
                  name: "شريحة محفوظة",
                  badge: "جديد",
                  imageUrl: "/demo/showcase/hero-1-desktop.webp",
                  ctaLabel: "تسوّق الآن",
                  ctaHref: "javascript:alert(1)",
                },
              ],
            }
          : s
      ),
    };

    const result = validateStoredStorefrontConfig(stored, report);
    expect(result.ok).toBe(true);
    const hero = result.data?.sections.find(s => s.id === "hero");
    expect(hero?.items).toEqual([
      {
        id: "slide-1",
        name: "شريحة محفوظة",
        badge: "جديد",
        imageUrl: "/demo/showcase/hero-1-desktop.webp",
        ctaLabel: "تسوّق الآن",
      },
    ]);
    expect(report).toEqual([
      expect.objectContaining({
        key: "ctaHref",
        section: "hero",
        reason: "invalid-item-cta-href",
        detail: "unsafe-url",
      }),
    ]);
  });

  it("uses neutral default benefits copy and 'منتجاتنا' title for DEFAULT_SHOWCASE_CONFIG", () => {
    const grid = DEFAULT_SHOWCASE_CONFIG.sections.find(s => s.type === "product_grid");
    expect(grid?.settings.title).toBe("منتجاتنا");

    const benefits = DEFAULT_SHOWCASE_CONFIG.sections.find(s => s.type === "benefits");
    expect(benefits?.enabled).toBe(false);
    expect(benefits?.items).toEqual([
      { id: "benefit-delivery", name: "التوصيل", text: "حسب الولاية", icon: "truck" },
      { id: "benefit-cod", name: "الدفع عند الاستلام", text: "خلص كي توصلك السلعة", icon: "banknote" },
      { id: "benefit-returns", name: "الإرجاع", text: "وفق سياسة المتجر", icon: "return" },
      { id: "benefit-support", name: "تواصل مباشر", text: "لاستفسارات الطلب", icon: "shield" },
    ]);
  });
});
