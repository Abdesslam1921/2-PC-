import type { TechProduct } from "./types";

export const TECH_DEMO_ASSET_PREFIX = "/demo/tech-showcase/";

export const TECH_DEMO_HERO_SLIDES = [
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
] as const;

export const TECH_DEMO_PROMO_IMAGE = "/demo/tech-showcase/promo-tech.webp";

export interface TechDemoCategory {
  id: string;
  name: string;
  imageUrl?: string;
  isDemo: true;
}

export const TECH_DEMO_CATEGORIES: TechDemoCategory[] = [
  {
    id: "cat-audio",
    name: "صوتيات",
    imageUrl: "/demo/tech-showcase/cat-audio.webp",
    isDemo: true,
  },
  {
    id: "cat-wearables",
    name: "ساعات ذكية",
    imageUrl: "/demo/tech-showcase/cat-wearables.webp",
    isDemo: true,
  },
  {
    id: "cat-charging",
    name: "شحن وطاقة",
    imageUrl: "/demo/tech-showcase/cat-charging.webp",
    isDemo: true,
  },
  {
    id: "cat-accessories",
    name: "إكسسوارات تقنية",
    imageUrl: "/demo/tech-showcase/cat-accessories.webp",
    isDemo: true,
  },
];

export interface TechDemoProduct {
  id: number;
  slug: string;
  title: string;
  category: string;
  price: string;
  compareAtPrice: string | null;
  description: string;
  images: Array<{ id: number; url: string; alt: string }>;
  options: Array<{ id: number; color?: string; size?: string; stock: number }>;
  isDemo: true;
}

export const TECH_DEMO_PRODUCTS: TechDemoProduct[] = [
  {
    id: -201,
    slug: "demo-1",
    title: "سماعة رأس لاسلكية بعزل ضوضاء",
    category: "صوتيات",
    price: "11500",
    compareAtPrice: "13900",
    description: "منتج تجريبي للمعاينة فقط — تصميم مريح حول الأذن مع صوت متوازن وبطارية مناسبة للاستخدام اليومي.",
    images: [
      {
        id: -20101,
        url: "/demo/tech-showcase/prod-1.webp",
        alt: "سماعة رأس لاسلكية بعزل ضوضاء",
      },
    ],
    options: [
      { id: -2011, color: "أسود مطفي", stock: 10 },
      { id: -2012, color: "تيتانيوم داكن", stock: 6 },
    ],
    isDemo: true,
  },
  {
    id: -202,
    slug: "demo-2",
    title: "ساعة ذكية بشاشة AMOLED",
    category: "ساعات ذكية",
    price: "14800",
    compareAtPrice: null,
    description: "منتج تجريبي للمعاينة فقط — إطار معدني دائري خفيف ومريح للارتداء اليومي.",
    images: [
      {
        id: -20201,
        url: "/demo/tech-showcase/prod-2.webp",
        alt: "ساعة ذكية بشاشة AMOLED",
      },
    ],
    options: [
      { id: -2021, color: "رمادي معدني", size: "42mm", stock: 8 },
      { id: -2022, color: "أسود", size: "46mm", stock: 5 },
    ],
    isDemo: true,
  },
  {
    id: -203,
    slug: "demo-3",
    title: "سماعات أذن لاسلكية داخل الأذن",
    category: "صوتيات",
    price: "5900",
    compareAtPrice: "7200",
    description: "منتج تجريبي للمعاينة فقط — علبة شحن مدمجة وصوت واضح للمكالمات والموسيقى.",
    images: [
      {
        id: -20301,
        url: "/demo/tech-showcase/prod-3.webp",
        alt: "سماعات أذن لاسلكية داخل الأذن",
      },
    ],
    options: [{ id: -2031, color: "فحمي", stock: 14 }],
    isDemo: true,
  },
  {
    id: -204,
    slug: "demo-4",
    title: "بنك طاقة سريع 20000mAh",
    category: "شحن وطاقة",
    price: "4900",
    compareAtPrice: null,
    description: "منتج تجريبي للمعاينة فقط — هيكل ألمنيوم متين للشحن العملي أثناء التنقل مع كابل مضفر.",
    images: [
      {
        id: -20401,
        url: "/demo/tech-showcase/prod-4.webp",
        alt: "بنك طاقة سريع 20000mAh",
      },
    ],
    options: [{ id: -2041, color: "فضي ألمنيوم", size: "20000mAh", stock: 12 }],
    isDemo: true,
  },
  {
    id: -205,
    slug: "demo-5",
    title: "موزع USB-C متعدد المنافذ",
    category: "شحن وطاقة",
    price: "3400",
    compareAtPrice: "4200",
    description: "منتج تجريبي للمعاينة فقط — هيكل معدني داكن مع كابل USB-C مضفر لتوسيع منافذ العمل والتنقل.",
    images: [
      {
        id: -20501,
        url: "/demo/tech-showcase/prod-5.webp",
        alt: "موزع USB-C متعدد المنافذ",
      },
    ],
    options: [{ id: -2051, color: "رمادي داكن", stock: 15 }],
    isDemo: true,
  },
  {
    id: -206,
    slug: "demo-6",
    title: "فأرة لاسلكية مريحة للعمل",
    category: "إكسسوارات تقنية",
    price: "2800",
    compareAtPrice: null,
    description: "منتج تجريبي للمعاينة فقط — تصميم مريح لليد مع لون أسود مطفي مناسب لمكتب العمل اليومي.",
    images: [
      {
        id: -20601,
        url: "/demo/tech-showcase/prod-6.webp",
        alt: "فأرة لاسلكية مريحة للعمل",
      },
    ],
    options: [{ id: -2061, color: "أسود مطفي", stock: 18 }],
    isDemo: true,
  },
];

export function stripTechDemoAssetUrl(
  url: string | undefined | null,
  allowDemo: boolean
): string {
  const value = typeof url === "string" ? url.trim() : "";
  if (!value) return "";
  if (!allowDemo && value.includes("/demo/")) return "";
  return value;
}

export function demoToTechProduct(item: TechDemoProduct): TechProduct {
  return {
    id: item.id,
    slug: item.slug,
    isDemo: true,
    title: item.title,
    description: item.description,
    productKind: "physical",
    currency: "DZD",
    collectionName: item.category,
    price: item.price,
    compareAtPrice: item.compareAtPrice,
    inventory: 0,
    trackInventory: false,
    continueSelling: false,
    images: item.images.map(img => ({
      id: img.id,
      url: img.url,
      altText: img.alt,
    })),
    variants: item.options.map(opt => ({
      id: opt.id,
      color: opt.color ?? null,
      size: opt.size ?? null,
      price: item.price,
      compareAtPrice: item.compareAtPrice,
      stock: opt.stock,
      available: true,
    })),
  };
}

export function findTechDemoProduct(slug: string): TechDemoProduct | null {
  return TECH_DEMO_PRODUCTS.find(item => item.slug === slug) ?? null;
}
