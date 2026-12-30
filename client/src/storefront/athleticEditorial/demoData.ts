import type { StorefrontSectionItem } from "@shared/storefront/storefrontConfig";
import type { AthleticProduct } from "./types";

export interface AthleticDemoProduct {
  id: number;
  slug: string;
  isDemo: true;
  title: string;
  description: string;
  category: string;
  price: string;
  compareAtPrice: string | null;
  currency: "DZD";
  images: Array<{ id: number; url: string; alt: string }>;
}

/**
 * Dedicated Athletic Editorial demo catalog.
 *
 * Currently contains ONLY the verified newly generated assets (prod-1, prod-2).
 * Remaining demo slots (prod-3..prod-6) are intentionally omitted until their
 * dedicated images are generated; appending them here requires zero code changes.
 */
export const ATHLETIC_DEMO_PRODUCTS: AthleticDemoProduct[] = [
  {
    id: -101,
    slug: "demo-1",
    isDemo: true,
    title: "حذاء جري خفيف بوسادة هوائية",
    description:
      "حذاء جري رياضي بخامة شبكية مسامية ونعل مبطّن خفيف الوزن لراحة وثبات أثناء التمرين والجري اليومي.",
    category: "أحذية",
    price: "9800",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1001,
        url: "/demo/athletic-editorial/prod-1.webp",
        alt: "حذاء جري خفيف بوسادة هوائية",
      },
    ],
  },
  {
    id: -102,
    slug: "demo-2",
    isDemo: true,
    title: "سترة تدريب مقاومة للرياح",
    description:
      "سترة رياضية خفيفة بسحّاب مقاوم للماء وقصة مريحة تمنحك حرية الحركة في الجري والتمارين الخارجية.",
    category: "ملابس رياضية",
    price: "6400",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1002,
        url: "/demo/athletic-editorial/prod-2.webp",
        alt: "سترة تدريب مقاومة للرياح",
      },
    ],
  },
];

/**
 * Dedicated Athletic Editorial demo categories.
 * Currently includes ONLY categories with dedicated generated photos.
 */
export const ATHLETIC_DEMO_CATEGORIES: Array<{
  id: string;
  name: string;
  imageUrl: string;
  isDemo: true;
}> = [
  {
    id: "demo-cat-shoes",
    name: "أحذية",
    imageUrl: "/demo/athletic-editorial/cat-shoes.webp",
    isDemo: true,
  },
  {
    id: "demo-cat-accessories",
    name: "إكسسوارات",
    imageUrl: "/demo/athletic-editorial/cat-accessories.webp",
    isDemo: true,
  },
];

export const ATHLETIC_DEMO_PROMO_IMAGE =
  "/demo/athletic-editorial/promo-editorial.webp";

export const ATHLETIC_DEMO_HERO_SLIDES: StorefrontSectionItem[] = [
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
];

/**
 * Strips local `/demo/...` asset paths whenever preview demo mode is inactive
 * so stock/demo imagery never leaks to a public storefront or when demo is OFF.
 */
export function stripDemoAssetUrl(
  url: string | null | undefined,
  allowDemoImages: boolean
): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed) return "";
  if (!allowDemoImages && trimmed.startsWith("/demo/")) return "";
  return trimmed;
}

export function findAthleticDemoProduct(
  slugOrId: string | undefined
): AthleticDemoProduct | null {
  if (!slugOrId) return null;
  const key = slugOrId.trim().toLowerCase();
  if (!key) return null;
  return (
    ATHLETIC_DEMO_PRODUCTS.find(
      item => item.slug === key || String(item.id) === key
    ) ?? null
  );
}

export function demoToAthleticProduct(
  demo: AthleticDemoProduct
): AthleticProduct {
  return {
    id: demo.id,
    slug: demo.slug,
    isDemo: true,
    title: demo.title,
    description: demo.description,
    productKind: "physical",
    currency: demo.currency,
    collectionName: demo.category,
    price: demo.price,
    compareAtPrice: demo.compareAtPrice,
    inventory: 0,
    trackInventory: false,
    continueSelling: false,
    images: demo.images.map(img => ({
      id: img.id,
      url: img.url,
      altText: img.alt,
    })),
    variants: [],
  };
}
