import type { LuxuryProduct } from "./types";

export interface LuxuryDemoProduct {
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

function galleryArtSvg(variant: number, label: string): string {
  const safeLabel = label.replace(/[<>&"']/g, "");
  const shapes = [
    `<rect x="195" y="130" width="210" height="320" rx="2" fill="#E5E1D8"/><rect x="225" y="160" width="150" height="260" fill="#FAF9F6"/><line x1="255" y1="360" x2="345" y2="360" stroke="#7A5C38" stroke-width="2"/>`,
    `<circle cx="300" cy="270" r="115" fill="#E5E1D8"/><circle cx="300" cy="270" r="82" fill="#FAF9F6"/><rect x="240" y="405" width="120" height="10" fill="#111111" opacity="0.12"/>`,
    `<rect x="170" y="190" width="260" height="190" fill="#E5E1D8"/><rect x="200" y="220" width="200" height="130" fill="#FAF9F6"/><line x1="170" y1="415" x2="430" y2="415" stroke="#111111" stroke-opacity="0.18" stroke-width="2"/>`,
    `<polygon points="300,130 420,390 180,390" fill="#E5E1D8"/><polygon points="300,185 378,362 222,362" fill="#FAF9F6"/><circle cx="300" cy="308" r="24" fill="#7A5C38" opacity="0.28"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><rect width="600" height="600" fill="#F2F0EB"/><rect x="36" y="36" width="528" height="528" fill="none" stroke="#DDD8CE" stroke-width="1"/>${shapes[variant % shapes.length]}<text x="300" y="510" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#5C5852" letter-spacing="2">${safeLabel}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const LUXURY_DEMO_HERO_IMAGE = galleryArtSvg(0, "COLLECTION");

export const LUXURY_DEMO_PRODUCTS: LuxuryDemoProduct[] = [
  {
    id: -101,
    slug: "demo-1",
    isDemo: true,
    title: "قطعة عرض رقم 1",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الأولى",
    price: "4200",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1001, url: galleryArtSvg(0, "PIECE 01"), alt: "قطعة عرض رقم 1" },
    ],
  },
  {
    id: -102,
    slug: "demo-2",
    isDemo: true,
    title: "قطعة عرض رقم 2",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الأولى",
    price: "5800",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1002, url: galleryArtSvg(1, "PIECE 02"), alt: "قطعة عرض رقم 2" },
    ],
  },
  {
    id: -103,
    slug: "demo-3",
    isDemo: true,
    title: "قطعة عرض رقم 3",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الثانية",
    price: "7400",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1003, url: galleryArtSvg(2, "PIECE 03"), alt: "قطعة عرض رقم 3" },
    ],
  },
  {
    id: -104,
    slug: "demo-4",
    isDemo: true,
    title: "قطعة عرض رقم 4",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الثانية",
    price: "3600",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1004, url: galleryArtSvg(3, "PIECE 04"), alt: "قطعة عرض رقم 4" },
    ],
  },
  {
    id: -105,
    slug: "demo-5",
    isDemo: true,
    title: "قطعة عرض رقم 5",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الثالثة",
    price: "6100",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1005, url: galleryArtSvg(0, "PIECE 05"), alt: "قطعة عرض رقم 5" },
    ],
  },
  {
    id: -106,
    slug: "demo-6",
    isDemo: true,
    title: "قطعة عرض رقم 6",
    description: "منتج تجريبي للمعاينة الداخلية فقط. استبدله بمنتجات متجرك الحقيقية.",
    category: "المجموعة الثالثة",
    price: "8900",
    compareAtPrice: null,
    currency: "DZD",
    images: [
      { id: -1006, url: galleryArtSvg(1, "PIECE 06"), alt: "قطعة عرض رقم 6" },
    ],
  },
];

export const LUXURY_DEMO_CATEGORIES: Array<{
  id: string;
  name: string;
  imageUrl: string;
  isDemo: true;
}> = [
  {
    id: "demo-cat-1",
    name: "المجموعة الأولى",
    imageUrl: galleryArtSvg(0, "01"),
    isDemo: true,
  },
  {
    id: "demo-cat-2",
    name: "المجموعة الثانية",
    imageUrl: galleryArtSvg(2, "02"),
    isDemo: true,
  },
  {
    id: "demo-cat-3",
    name: "المجموعة الثالثة",
    imageUrl: galleryArtSvg(3, "03"),
    isDemo: true,
  },
];

export function findLuxuryDemoProduct(
  slugOrId: string | undefined
): LuxuryDemoProduct | null {
  if (!slugOrId) return null;
  const key = slugOrId.trim().toLowerCase();
  if (!key) return null;
  return (
    LUXURY_DEMO_PRODUCTS.find(
      item => item.slug === key || String(item.id) === key
    ) ?? null
  );
}

export function demoToLuxuryProduct(demo: LuxuryDemoProduct): LuxuryProduct {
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
