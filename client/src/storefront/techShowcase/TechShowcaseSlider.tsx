import { useRef, type CSSProperties } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { TechShowcaseProductCard } from "./TechShowcaseProductCard";
import {
  getTechProductCoverUrl,
  scrollToTechTarget,
  str,
  TECH_WRAP,
  type TechProduct,
} from "./types";

export function TechShowcaseSlider({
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
  products: TechProduct[];
  onOpenProduct: (product: TechProduct) => void;
  onAddProduct: (product: TechProduct) => boolean;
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
  const title = str(section.settings.title, "أبرز الإصدارات").trim();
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
      id="tech-featured"
      style={style}
      className="bg-[var(--sf-color-surface,#FFFFFF)] py-10 sm:py-14 lg:py-16"
    >
      <div className={TECH_WRAP}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
          <div>
            {title ? (
              <h2 className="text-[24px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)] sm:text-[32px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1 text-[13px] font-medium text-[var(--sf-color-text-muted,#475569)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToTechTarget("tech-grid")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] px-3.5 text-[12px] font-bold text-[var(--sf-color-text,#0B1220)] transition hover:border-[var(--sf-color-accent,#1D4ED8)]"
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
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)] transition hover:border-[var(--sf-color-accent,#1D4ED8)]"
                >
                  <ChevronRight className="size-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => slide(-1)}
                  aria-label="التالي"
                  className="grid size-9 place-items-center rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)] transition hover:border-[var(--sf-color-accent,#1D4ED8)]"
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
          className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 scroll-ps-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-6 sm:gap-5 sm:px-6 sm:scroll-ps-6 md:mx-0 md:px-0 md:scroll-ps-0 ${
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
                  ? "w-[89.5vw] max-w-[350px] shrink-0 snap-start snap-always md:w-auto md:max-w-none md:shrink"
                  : "w-[89.5vw] max-w-[350px] shrink-0 snap-start snap-always md:w-[300px] md:max-w-none lg:w-[320px]"
              }
            >
              <TechShowcaseProductCard
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
                showCart={showCart}
                knownBroken={Boolean(
                  getTechProductCoverUrl(product) &&
                    brokenImageUrls?.[getTechProductCoverUrl(product)]
                )}
                onImageBroken={onImageBroken}
                sizes="(max-width: 768px) 90vw, 33vw"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
