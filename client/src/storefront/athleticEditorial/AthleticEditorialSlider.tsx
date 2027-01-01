import { useRef, type CSSProperties } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { AthleticEditorialProductCard } from "./AthleticEditorialProductCard";
import {
  ATHLETIC_WRAP,
  getProductCoverUrl,
  scrollToAthleticTarget,
  str,
  type AthleticProduct,
} from "./types";

export function AthleticEditorialSlider({
  section,
  products,
  onOpenProduct,
  onAddProduct,
  showCart = true,
  brokenImageUrls,
  onImageBroken,
  style,
}: {
  section: StorefrontSection;
  products: AthleticProduct[];
  onOpenProduct: (product: AthleticProduct) => void;
  onAddProduct: (product: AthleticProduct) => boolean;
  showCart?: boolean;
  brokenImageUrls?: Record<string, true>;
  onImageBroken?: (url: string) => void;
  style?: CSSProperties;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const limit =
    typeof section.settings.limit === "number" && section.settings.limit > 0
      ? section.settings.limit
      : 6;
  const items = products.slice(0, limit);
  const title = str(section.settings.title, "وصل حديثاً").trim();
  const subtitle = str(section.settings.subtitle).trim();

  if (items.length === 0) return null;

  const useDesktopGrid = items.length <= 3;

  const slide = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el || typeof el.scrollBy !== "function") return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section
      id="athletic-featured"
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14 lg:py-16"
    >
      <div className={ATHLETIC_WRAP}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToAthleticTarget("athletic-grid")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--sf-color-surface-muted,#F5F5F5)] px-3.5 text-[12.5px] font-bold text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-border,#E5E5E5)]"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="size-3.5" strokeWidth={2.2} />
            </button>
            {!useDesktopGrid ? (
              <div className="hidden items-center gap-1.5 md:flex">
                <button
                  type="button"
                  onClick={() => slide(1)}
                  aria-label="السابق"
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
                >
                  <ChevronRight className="size-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => slide(-1)}
                  aria-label="التالي"
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
                >
                  <ChevronLeft className="size-4" strokeWidth={2.2} />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div
          ref={trackRef}
          data-featured-layout={useDesktopGrid ? "desktop-grid" : "desktop-scroll"}
          className={`flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5 ${
            useDesktopGrid
              ? "md:grid md:grid-cols-3 md:overflow-visible md:pb-0 md:snap-none"
              : ""
          }`}
        >
          {items.map(product => (
            <div
              key={product.id}
              className={
                useDesktopGrid
                  ? "w-[68vw] max-w-[260px] shrink-0 snap-start md:w-auto md:max-w-none md:shrink"
                  : "w-[68vw] max-w-[260px] shrink-0 snap-start md:w-[300px] md:max-w-none lg:w-[320px]"
              }
            >
              <AthleticEditorialProductCard
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                showCart={showCart}
                knownBroken={Boolean(
                  getProductCoverUrl(product) &&
                    brokenImageUrls?.[getProductCoverUrl(product)]
                )}
                onImageBroken={onImageBroken}
                sizes="(max-width: 768px) 70vw, 33vw"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
