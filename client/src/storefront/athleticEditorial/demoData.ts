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
 * Dedicated Athletic Editorial demo catalog (6 unique Nano Banana assets).
 * Used strictly in merchant preview (`allowDemo={true}` + `previewDemo !== false`);
 * never rendered on public storefronts (`allowDemo={false}`).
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
  {
    id: -103,
    slug: "demo-3",
    isDemo: true,
    title: "حقيبة جيم عملية متعددة الجيوب",
    description:
      "حقيبة رياضية منظّمة بأحزمة حمل متينة وجيوب بسحّابات لحفظ أغراض التمرين والتنقل اليومي.",
    category: "إكسسوارات",
    price: "5200",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1003,
        url: "/demo/athletic-editorial/prod-3.webp",
        alt: "حقيبة جيم عملية متعددة الجيوب",
      },
    ],
  },
  {
    id: -104,
    slug: "demo-4",
    isDemo: true,
    title: "قارورة رياضية حرارية فولاذية",
    description:
      "قارورة معزولة من الفولاذ غير القابل للصدأ بطلاء أسود مطفي وغطاء بحلقة حمل عملية للتمارين.",
    category: "إكسسوارات",
    price: "2800",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1004,
        url: "/demo/athletic-editorial/prod-4.webp",
        alt: "قارورة رياضية حرارية فولاذية",
      },
    ],
  },
  {
    id: -105,
    slug: "demo-5",
    isDemo: true,
    title: "طقم حبل قفز وقفازات تدريب",
    description:
      "طقم تمارين متكامل يضم حبل قفز سريع قابل للتعديل مع قفازات مبطّنة لحماية اليدين وثبات القبضة.",
    category: "تدريب",
    price: "3600",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1005,
        url: "/demo/athletic-editorial/prod-5.webp",
        alt: "طقم حبل قفز وقفازات تدريب",
      },
    ],
  },
  {
    id: -106,
    slug: "demo-6",
    isDemo: true,
    title: "شورت رياضي خفيف سريع الجفاف",
    description:
      "شورت تدريب وجري بقماش تقني خفيف يمتص الرطوبة مع حزام خصر مريح لحرية كاملة أثناء الحركة.",
    category: "ملابس رياضية",
    price: "3200",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      {
        id: -1006,
        url: "/demo/athletic-editorial/prod-6.webp",
        alt: "شورت رياضي خفيف سريع الجفاف",
      },
    ],
  },
];

/**
 * Dedicated Athletic Editorial demo categories (4 unique Nano Banana assets).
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
    id: "demo-cat-apparel",
    name: "ملابس رياضية",
    imageUrl: "/demo/athletic-editorial/cat-apparel.webp",
    isDemo: true,
  },
  {
    id: "demo-cat-accessories",
    name: "إكسسوارات",
    imageUrl: "/demo/athletic-editorial/cat-accessories.webp",
    isDemo: true,
  },
  {
    id: "demo-cat-training",
    name: "تدريب",
    imageUrl: "/demo/athletic-editorial/cat-training.webp",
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
