import { useRef, type CSSProperties } from "react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseProductCard } from "./ShowcaseProductCard";
import {
  RuneArrowLeftIcon,
  RuneChevronLeftIcon,
  RuneChevronRightIcon,
} from "./runeIcons";
import {
  SHOWCASE_WRAP,
  scrollToShowcaseTarget,
  str,
  type ShowcaseProduct,
} from "./types";

export function ShowcaseSlider({
  section,
  products,
  onOpenProduct,
  onAddProduct,
  style,
}: {
  section: StorefrontSection;
  products: ShowcaseProduct[];
  onOpenProduct: (product: ShowcaseProduct) => void;
  onAddProduct: (product: ShowcaseProduct) => boolean;
  style?: CSSProperties;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : 6;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, "وصل حديثاً");
  const subtitle = str(section.settings.subtitle).trim();

  if (!items.length) return null;

  const slide = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el || typeof el.scrollBy !== "function") return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section
      id="showcase-featured"
      style={style}
      className="border-y border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] py-5 sm:py-8"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)] sm:text-[21px]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-[12.5px] text-[var(--sf-color-text-muted,#63636B)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToShowcaseTarget("showcase-grid")}
              className="inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-semibold text-[var(--sf-color-primary,#0F5C54)] transition hover:bg-[var(--sf-color-accent-soft,#E6F2F0)]"
            >
              الكل
              <RuneArrowLeftIcon className="size-3.5" />
            </button>
            {items.length > 2 ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => slide(1)}
                  aria-label="السابق"
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#18181B)] transition hover:border-[var(--sf-color-primary,#0F5C54)] hover:text-[var(--sf-color-primary,#0F5C54)]"
                >
                  <RuneChevronRightIcon className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => slide(-1)}
                  aria-label="التالي"
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#18181B)] transition hover:border-[var(--sf-color-primary,#0F5C54)] hover:text-[var(--sf-color-primary,#0F5C54)]"
                >
                  <RuneChevronLeftIcon className="size-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4"
        >
          {items.map(product => (
            <div
              key={product.id}
              className="w-[146px] shrink-0 snap-start sm:w-[205px] md:w-[235px]"
            >
              <ShowcaseProductCard
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                compact
                sizes="(max-width: 640px) 150px, 240px"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
