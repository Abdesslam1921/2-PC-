import type { ShowcaseProduct } from "./types";

export interface ShowcaseDemoProduct {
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

export const SHOWCASE_DEMO_PRODUCTS: ShowcaseDemoProduct[] = [
  {
    id: -1,
    slug: "demo-1",
    isDemo: true,
    title: "مصباح مكتب معدني عصري",
    description:
      "مصباح مكتب بتصميم معدني أسود وإضاءة دافئة مريحة للقراءة والعمل اليومي، مثالي لطاولات المكتب وغرف المعيشة.",
    category: "ديكور وإضاءة",
    price: "7200",
    compareAtPrice: "8900",
    currency: "DZD",
    images: [{ id: -101, url: "/demo/showcase/prod-1.webp", alt: "مصباح مكتب معدني عصري" }],
  },
  {
    id: -2,
    slug: "demo-2",
    isDemo: true,
    title: "نبتة ديكور بسيراميك أبيض",
    description:
      "نبتة داخلية أنيقة داخل مزهرية سيراميك بيضاء مطفية تضيف لمسة طبيعية هادئة للرفوف والطاولات الجانبية.",
    category: "ديكور وإضاءة",
    price: "3400",
    compareAtPrice: null,
    currency: "DZD",
    images: [{ id: -102, url: "/demo/showcase/prod-2.webp", alt: "نبتة ديكور بسيراميك أبيض" }],
  },
  {
    id: -3,
    slug: "demo-3",
    isDemo: true,
    title: "طقم كرسيين عصريين مبطنين",
    description:
      "كرسيان مبطنان بألوان هادئة وهيكل ثابت مريح للاستخدام اليومي في الصالون أو ركن القهوة.",
    category: "أثاث منزلي",
    price: "18500",
    compareAtPrice: "22000",
    currency: "DZD",
    images: [{ id: -103, url: "/demo/showcase/prod-3.webp", alt: "طقم كرسيين عصريين مبطنين" }],
  },
  {
    id: -4,
    slug: "demo-4",
    isDemo: true,
    title: "سماعات لاسلكية بيضاء",
    description:
      "سماعات رأس لاسلكية بتصميم خفيف وعزل مريح للضوضاء مع بطارية تدوم طوال اليوم للاستماع والمكالمات.",
    category: "إلكترونيات",
    price: "8400",
    compareAtPrice: "10500",
    currency: "DZD",
    images: [{ id: -104, url: "/demo/showcase/prod-4.webp", alt: "سماعات لاسلكية بيضاء" }],
  },
  {
    id: -5,
    slug: "demo-5",
    isDemo: true,
    title: "حقيبة جلدية يومية أنيقة",
    description:
      "حقيبة يد عملية بخامة جلدية متينة وتقسيم داخلي منظم تناسب التنقل اليومي والعمل.",
    category: "إكسسوارات",
    price: "6800",
    compareAtPrice: null,
    currency: "DZD",
    images: [{ id: -105, url: "/demo/showcase/prod-5.webp", alt: "حقيبة جلدية يومية أنيقة" }],
  },
  {
    id: -6,
    slug: "demo-6",
    isDemo: true,
    title: "عبوة عناية زجاجية فاخرة",
    description:
      "زجاجة قطارة كهرمانية للعناية اليومية بتركيبة لطيفة وتصميم عملي يحفظ جودة المكونات.",
    category: "عناية وجمال",
    price: "2900",
    compareAtPrice: "3600",
    currency: "DZD",
    images: [{ id: -106, url: "/demo/showcase/prod-6.webp", alt: "عبوة عناية زجاجية فاخرة" }],
  },
];

export const SHOWCASE_DEMO_CATEGORIES: Array<{
  id: string;
  name: string;
  imageUrl: string;
  isDemo: true;
}> = [
  { id: "demo-cat-1", name: "ديكور وإضاءة", imageUrl: "/demo/showcase/prod-1.webp", isDemo: true },
  { id: "demo-cat-2", name: "أثاث منزلي", imageUrl: "/demo/showcase/prod-3.webp", isDemo: true },
  { id: "demo-cat-3", name: "إلكترونيات", imageUrl: "/demo/showcase/prod-4.webp", isDemo: true },
  { id: "demo-cat-4", name: "إكسسوارات", imageUrl: "/demo/showcase/prod-5.webp", isDemo: true },
];

export function findDemoProduct(slugOrId: string | undefined): ShowcaseDemoProduct | null {
  if (!slugOrId) return null;
  const key = slugOrId.trim().toLowerCase();
  if (!key) return null;
  return SHOWCASE_DEMO_PRODUCTS.find(item => item.slug === key || String(item.id) === key) ?? null;
}

export function demoToShowcaseProduct(demo: ShowcaseDemoProduct): ShowcaseProduct {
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
    images: demo.images.map(img => ({ id: img.id, url: img.url, altText: img.alt })),
    variants: [],
  };
}
