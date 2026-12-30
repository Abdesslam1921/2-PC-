import type { StorefrontSectionItem } from "@shared/storefront/storefrontConfig";
import {
  SHOWCASE_DEMO_CATEGORIES,
  SHOWCASE_DEMO_PRODUCTS,
  type ShowcaseDemoProduct,
} from "../showcase/demoData";
import type { LuxuryProduct } from "./types";

export type LuxuryDemoProduct = ShowcaseDemoProduct;

export const LUXURY_DEMO_PRODUCTS: LuxuryDemoProduct[] = SHOWCASE_DEMO_PRODUCTS;

export const LUXURY_DEMO_CATEGORIES = SHOWCASE_DEMO_CATEGORIES;

export const LUXURY_DEMO_PROMO_IMAGE = "/demo/showcase/hero-2-mobile.webp";

export const LUXURY_DEMO_HERO_SLIDES: StorefrontSectionItem[] = [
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
];

export const LUXURY_DEMO_HERO_IMAGE = "/demo/showcase/hero-1-desktop.webp";

/**
 * Strips local `/demo/...` asset paths whenever preview demo mode is inactive
 * so stock demo imagery never renders on a public storefront or with demo OFF.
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
