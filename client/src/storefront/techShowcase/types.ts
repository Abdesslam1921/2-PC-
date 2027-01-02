export const TECH_WRAP =
  "mx-auto w-full max-w-[var(--sf-container-max,1440px)] px-4 sm:px-8 lg:px-12";

export type TechProductVariant = {
  id: number;
  color?: string | null;
  size?: string | null;
  price: string | null;
  compareAtPrice: string | null;
  stock: number;
  showStockThreshold?: number;
  imageId?: number | null;
  available: boolean;
};

export type TechProduct = {
  id: number;
  slug?: string;
  isDemo?: true;
  title: string;
  description: string;
  productType?: string | null;
  productKind: "physical" | "digital";
  currency: string;
  collectionName: string | null;
  categoryIds?: number[];
  price: string | null;
  compareAtPrice: string | null;
  inventory: number;
  trackInventory: boolean;
  continueSelling: boolean;
  freeDelivery?: boolean;
  images: Array<{ id: number; url: string; altText: string | null }>;
  variants: TechProductVariant[];
};

export type TechNavLink = {
  label: string;
  target: string;
};

export type TechChipItem = {
  id: string;
  name: string;
  slug?: string;
};

export const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

export function getTechProductCoverUrl(product: TechProduct): string {
  return product.images[0]?.url?.trim() ?? "";
}

export function formatTechMoney(
  value: string | null | undefined,
  currency = "DZD"
): string {
  if (!value) return "السعر غير محدد";
  const suffix = currency === "EUR" ? "€" : currency === "USD" ? "$" : "دج";
  return `${new Intl.NumberFormat("ar-DZ", {
    maximumFractionDigits: 2,
  }).format(Number(value))} ${suffix}`;
}

export function resolveTechPrice(product: TechProduct) {
  const variant =
    product.variants.find(item => item.available && item.price !== null) ??
    product.variants.find(item => item.price !== null) ??
    product.variants[0];
  const price = product.price ?? variant?.price ?? null;
  const compareAtPrice =
    product.compareAtPrice ?? variant?.compareAtPrice ?? null;
  const discount =
    compareAtPrice && price && Number(compareAtPrice) > Number(price)
      ? Math.round(
          ((Number(compareAtPrice) - Number(price)) / Number(compareAtPrice)) *
            100
        )
      : null;
  return { variant, price, compareAtPrice, discount };
}

export function scrollToTechTarget(targetId: string) {
  if (typeof document === "undefined") return;
  const el = document.getElementById(targetId);
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
