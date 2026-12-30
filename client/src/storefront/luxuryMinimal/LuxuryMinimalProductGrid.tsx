import type { CSSProperties } from "react";
import { X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { LuxuryMinimalProductCard } from "./LuxuryMinimalProductCard";
import { LUXURY_WRAP, str, type LuxuryProduct } from "./types";

export function LuxuryMinimalProductGrid({
  id,
  section,
  defaultTitle,
  products,
  activeFilterLabel,
  onClearFilter,
  onOpenProduct,
  onAddProduct,
  showCart = true,
  style,
}: {
  id: string;
  section: StorefrontSection;
  defaultTitle: string;
  products: LuxuryProduct[];
  activeFilterLabel?: string;
  onClearFilter?: () => void;
  onOpenProduct: (product: LuxuryProduct) => void;
  onAddProduct: (product: LuxuryProduct) => boolean;
  showCart?: boolean;
  style?: CSSProperties;
}) {
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : products.length;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, defaultTitle).trim();
  const subtitle = str(section.settings.subtitle).trim();

  if (items.length === 0 && !activeFilterLabel) return null;

  return (
    <section
      id={id}
      style={style}
      className="bg-[var(--sf-color-background,#FAF9F6)] py-10 sm:py-14 lg:py-20"
    >
      <div className={LUXURY_WRAP}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--sf-color-border,#E5E1D8)] pb-4 sm:mb-9">
          <div>
            {title ? (
              <h2 className="text-[20px] font-semibold tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[26px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1.5 text-[13px] text-[var(--sf-color-text-muted,#5C5852)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {activeFilterLabel && onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] px-3 text-[12px] font-medium text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
              >
                <span>{activeFilterLabel}</span>
                <X className="size-3.5" strokeWidth={1.6} />
              </button>
            ) : null}
            {items.length > 0 ? (
              <span className="text-[12px] text-[var(--sf-color-text-muted,#5C5852)]">
                {items.length} منتج
              </span>
            ) : null}
          </div>
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-2 items-stretch gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:gap-x-7 lg:gap-y-10">
            {items.map(product => (
              <LuxuryMinimalProductCard
                key={product.id}
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                showCart={showCart}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[var(--sf-radius-lg,2px)] border border-dashed border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] px-6 py-12 text-center">
            <p className="text-[13.5px] text-[var(--sf-color-text-muted,#5C5852)]">
              لا توجد منتجات مطابقة لبحثك حالياً.
            </p>
            {onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="mt-4 inline-flex min-h-10 items-center rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-primary,#111111)] px-5 text-[12.5px] font-medium text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
              >
                عرض كل المنتجات
              </button>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
