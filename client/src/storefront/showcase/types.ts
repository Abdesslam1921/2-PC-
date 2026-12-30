export type ShowcaseProduct = {
  id: number;
  slug?: string;
  isDemo?: true;
  title: string;
  description: string;
  productKind: "physical" | "digital";
  currency: string;
  collectionName: string | null;
  price: string | null;
  compareAtPrice: string | null;
  inventory: number;
  trackInventory: boolean;
  continueSelling: boolean;
  images: Array<{ id: number; url: string; altText: string | null }>;
  variants: Array<{
    id: number;
    price: string | null;
    compareAtPrice: string | null;
    stock: number;
    available: boolean;
  }>;
};

export interface ShowcaseNavLink {
  label: string;
  target: string;
}

export interface ShowcaseChipItem {
  id: string;
  name: string;
  slug?: string;
}

export const SHOWCASE_WRAP =
  "mx-auto w-full max-w-[var(--sf-container-max,1240px)] px-4 sm:px-6";

export const str = (value: unknown, fallback = "") =>
  typeof value === "string" ? value : fallback;

export const formatShowcaseMoney = (value: string | null | undefined) =>
  value
    ? `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(Number(value))} دج`
    : "السعر غير محدد";

export function resolveShowcasePrice(product: ShowcaseProduct) {
  const variant =
    product.variants.find(item => item.price !== null) ?? product.variants[0];
  const price = product.price ?? variant?.price ?? null;
  const compareAtPrice =
    product.compareAtPrice ?? variant?.compareAtPrice ?? null;
  const discount =
    price && compareAtPrice && Number(compareAtPrice) > Number(price)
      ? Math.round((1 - Number(price) / Number(compareAtPrice)) * 100)
      : null;
  return { variant, price, compareAtPrice, discount };
}

export function scrollToShowcaseTarget(id: string) {
  if (typeof document === "undefined") return;
  const cleanId = id.replace(/^#/, "");
  const el = document.getElementById(cleanId);
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: "smooth" });
  }
}
