import { useRef, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseProductCard } from "./ShowcaseProductCard";
import { SHOWCASE_WRAP, str, type ShowcaseProduct } from "./types";

export function ShowcaseSlider({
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
  const trackRef = useRef<HTMLDivElement>(null);
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : 8;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, "الأكثر طلبًا");
  const subtitle = str(section.settings.subtitle);

  const slide = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section
      id="showcase-featured"
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-6 flex items-end justify-between gap-4">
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
          {items.length > 1 ? (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => slide(1)}
                aria-label="السابق"
                className="grid size-11 place-items-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#0F172A)] transition hover:border-[var(--sf-color-primary,#D62828)] hover:text-[var(--sf-color-primary,#D62828)]"
              >
                <ChevronRight className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => slide(-1)}
                aria-label="التالي"
                className="grid size-11 place-items-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#0F172A)] transition hover:border-[var(--sf-color-primary,#D62828)] hover:text-[var(--sf-color-primary,#D62828)]"
              >
                <ChevronLeft className="size-5" />
              </button>
            </div>
          ) : null}
        </div>

        {items.length ? (
          <div
            ref={trackRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {items.map(product => (
              <div
                key={product.id}
                className="w-[74%] shrink-0 snap-start sm:w-[44%] md:w-[31%] lg:w-[calc(25%-12px)]"
              >
                <ShowcaseProductCard
                  product={product}
                  onOpen={onOpenProduct}
                  onAdd={onAddProduct}
                  sizes="(max-width: 640px) 74vw, (max-width: 1024px) 33vw, 25vw"
                />
              </div>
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
