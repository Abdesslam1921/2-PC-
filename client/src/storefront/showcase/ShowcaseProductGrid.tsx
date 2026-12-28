import type { CSSProperties } from "react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseProductCard } from "./ShowcaseProductCard";
import { SHOWCASE_WRAP, str, type ShowcaseProduct } from "./types";

export function ShowcaseProductGrid({
  section,
  products,
  onOpenProduct,
  onAddProduct,
  style,
}: {
  section: StorefrontSection;
  products: ShowcaseProduct[];
  onOpenProduct: (id: number) => void;
  onAddProduct: (product: ShowcaseProduct) => void;
  style?: CSSProperties;
}) {
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : products.length;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, "كل المنتجات");
  const subtitle = str(section.settings.subtitle);

  return (
    <section
      id="showcase-grid"
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-black tracking-tight text-[var(--sf-color-text,#0F172A)] sm:text-[30px]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-[13.5px] text-[var(--sf-color-text-muted,#475569)]">
                {subtitle}
              </p>
            ) : null}
          </div>
          {products.length > 0 ? (
            <span className="rounded-full bg-[var(--sf-color-surface-muted,#EDF2F4)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--sf-color-text-muted,#475569)]">
              {items.length} منتج
            </span>
          ) : null}
        </div>

        {items.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9">
            {items.map(product => (
              <ShowcaseProductCard
                key={product.id}
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[var(--sf-radius-lg,20px)] border border-dashed border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] p-8 text-center text-sm text-[var(--sf-color-text-muted,#475569)]">
            لا توجد منتجات منشورة بعد.
          </div>
        )}
      </div>
    </section>
  );
}
