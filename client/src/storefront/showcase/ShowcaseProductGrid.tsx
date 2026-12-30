import type { CSSProperties } from "react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseProductCard } from "./ShowcaseProductCard";
import { RuneXIcon } from "./runeIcons";
import { SHOWCASE_WRAP, str, type ShowcaseProduct } from "./types";

export function ShowcaseProductGrid({
  section,
  products,
  activeFilterLabel,
  onClearFilter,
  onOpenProduct,
  onAddProduct,
  showCart = true,
  style,
}: {
  section: StorefrontSection;
  products: ShowcaseProduct[];
  activeFilterLabel?: string;
  onClearFilter?: () => void;
  onOpenProduct: (product: ShowcaseProduct) => void;
  onAddProduct: (product: ShowcaseProduct) => boolean;
  showCart?: boolean;
  style?: CSSProperties;
}) {
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : products.length;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, "منتجاتنا");
  const subtitle = str(section.settings.subtitle).trim();
  const gridCols =
    items.length === 3
      ? "grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-5"
      : "grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5";

  return (
    <section
      id="showcase-grid"
      style={style}
      className="bg-[var(--sf-color-background,#F6F6F4)] py-6 sm:py-9"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-6">
          <div>
            <h2 className="text-[18px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)] sm:text-[22px]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-[12.5px] text-[var(--sf-color-text-muted,#63636B)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {activeFilterLabel && onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] px-3 text-[12px] font-semibold text-[var(--sf-color-text,#18181B)] transition hover:border-[var(--sf-color-primary,#0F5C54)]"
              >
                <span>{activeFilterLabel}</span>
                <RuneXIcon className="size-3.5" />
              </button>
            ) : null}
            {items.length > 0 ? (
              <span className="rounded-full bg-[var(--sf-color-surface-muted,#F2F2EE)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--sf-color-text-muted,#63636B)]">
                {items.length} منتج
              </span>
            ) : null}
          </div>
        </div>

        {items.length ? (
          <div className={`grid ${gridCols}`}>
            {items.map(product => (
              <ShowcaseProductCard
                key={product.id}
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                showCart={showCart}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[14px] border border-dashed border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-8 text-center">
            <p className="text-[13.5px] font-medium text-[var(--sf-color-text-muted,#63636B)]">
              لا توجد منتجات مطابقة لبحثك حالياً.
            </p>
            {onClearFilter ? (
              <button
                type="button"
                onClick={onClearFilter}
                className="mt-3 inline-flex min-h-9 items-center rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-4 text-[12.5px] font-semibold text-[var(--sf-color-text,#18181B)] hover:border-[var(--sf-color-primary,#0F5C54)]"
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
