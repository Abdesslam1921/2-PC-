import type { CSSProperties } from "react";
import { X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { AthleticEditorialProductCard } from "./AthleticEditorialProductCard";
import { ATHLETIC_WRAP, str, type AthleticProduct } from "./types";

export function AthleticEditorialProductGrid({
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
  products: AthleticProduct[];
  activeFilterLabel?: string;
  onClearFilter?: () => void;
  onOpenProduct: (product: AthleticProduct) => void;
  onAddProduct: (product: AthleticProduct) => boolean;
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
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14 lg:py-16"
    >
      <div className={ATHLETIC_WRAP}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
          <div>
            {title ? (
              <h2 className="text-[24px] font-black tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[32px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1 text-[13px] font-medium text-[var(--sf-color-text-muted,#59595E)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {activeFilterLabel && onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] px-3.5 text-[12px] font-bold text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
              >
                <span>{activeFilterLabel}</span>
                <X className="size-3.5" strokeWidth={2} />
              </button>
            ) : null}
            {items.length > 0 ? (
              <span className="text-[12.5px] font-semibold text-[var(--sf-color-text-muted,#59595E)]">
                {items.length} منتج
              </span>
            ) : null}
          </div>
        </div>

        {items.length > 0 ? (
          <div
            data-grid-count={items.length}
            className={
              items.length === 1
                ? "mx-auto grid max-w-[340px] grid-cols-1 items-stretch sm:max-w-[380px]"
                : "grid grid-cols-2 items-stretch gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:gap-x-6 lg:gap-y-10"
            }
          >
            {items.map(product => (
              <AthleticEditorialProductCard
                key={product.id}
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                showCart={showCart}
              />
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] px-6 py-12 text-center">
            <p className="text-[14px] font-medium text-[var(--sf-color-text-muted,#59595E)]">
              لا توجد منتجات مطابقة لبحثك حالياً.
            </p>
            {onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[var(--sf-color-primary,#111111)] px-6 text-[13px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)]"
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
