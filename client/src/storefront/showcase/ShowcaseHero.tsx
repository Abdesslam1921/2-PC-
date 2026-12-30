import { useRef, useState, type CSSProperties } from "react";
import { isSafeCtaHref, type StorefrontSection } from "@shared/storefront/storefrontConfig";
import { RuneArrowLeftIcon, RuneChevronLeftIcon, RuneChevronRightIcon } from "./runeIcons";
import { SHOWCASE_WRAP, scrollToShowcaseTarget, str, type ShowcaseProduct } from "./types";

const NAV_BTN =
  "grid size-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/65 active:scale-[0.95] md:size-9";

interface HeroSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  desktopImage: string;
  mobileImage: string;
}

function buildSlides(section: StorefrontSection, storeName: string, fallbackProduct?: ShowcaseProduct): HeroSlide[] {
  const rawItems = section.items ?? [];
  if (rawItems.length > 0) {
    return rawItems.map(item => ({
      id: item.id,
      badge: str(item.badge).trim(),
      title: str(item.name, storeName),
      subtitle: str(item.text).trim(),
      ctaLabel: str(item.ctaLabel, "تسوّق الآن"),
      ctaHref: str(item.ctaHref, "#showcase-featured"),
      desktopImage: str(item.imageUrl).trim() || str(item.mobileImageUrl).trim(),
      mobileImage: str(item.mobileImageUrl).trim() || str(item.imageUrl).trim(),
    }));
  }
  const img = str(section.settings.imageUrl).trim() || fallbackProduct?.images[0]?.url || "";
  return [{
    id: "hero-default",
    badge: str(section.settings.eyebrow).trim(),
    title: str(section.settings.title, storeName),
    subtitle: str(section.settings.subtitle).trim(),
    ctaLabel: str(section.settings.ctaLabel, "تسوّق الآن"),
    ctaHref: "#showcase-featured",
    desktopImage: img,
    mobileImage: img,
  }];
}

export function ShowcaseHero({
  section,
  storeName,
  fallbackProduct,
  onNavigate,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  fallbackProduct?: ShowcaseProduct;
  onNavigate?: (href: string) => void;
  style?: CSSProperties;
}) {
  const slides = buildSlides(section, storeName, fallbackProduct);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const current = Math.min(activeIndex, slides.length - 1);

  const goTo = (index: number) => {
    const next = (index + slides.length) % slides.length;
    setActiveIndex(next);
    const child = trackRef.current?.children[next] as HTMLElement | undefined;
    if (child && typeof child.scrollIntoView === "function") {
      child.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }
  };

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
    if (idx >= 0 && idx < slides.length && idx !== activeIndex) setActiveIndex(idx);
  };

  const handleCta = (href: string) => {
    const trimmed = href.trim();
    if (!trimmed || !isSafeCtaHref(trimmed)) {
      scrollToShowcaseTarget("#showcase-featured");
      return;
    }
    if (trimmed.startsWith("#")) scrollToShowcaseTarget(trimmed);
    else if (trimmed.startsWith("/") && onNavigate) onNavigate(trimmed);
    else if (typeof window !== "undefined") window.location.assign(trimmed);
  };

  return (
    <section style={style} className="bg-[var(--sf-color-background,#F6F6F4)] pb-3 pt-2.5 md:pb-5 md:pt-4">
      <div className={SHOWCASE_WRAP}>
        <div className="relative overflow-hidden rounded-[var(--sf-radius-lg,16px)] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-raised,#18181B)]">
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {slides.map((slide, idx) => {
              const HeadingTag = idx === 0 ? "h1" : "h2";
              const imgSrc = slide.mobileImage || slide.desktopImage;
              return (
                <div
                  key={slide.id}
                  data-slide-index={idx}
                  data-active={idx === current ? "true" : "false"}
                  className="relative h-[212px] w-full shrink-0 snap-start overflow-hidden sm:h-[236px] md:h-[320px] lg:h-[340px]"
                >
                  {imgSrc ? (
                    <picture className="absolute inset-0 block size-full">
                      {slide.desktopImage ? (
                        <source media="(min-width: 768px)" srcSet={slide.desktopImage} />
                      ) : null}
                      <img
                        src={imgSrc}
                        alt={slide.title}
                        width={1200}
                        height={800}
                        loading={idx === 0 ? "eager" : "lazy"}
                        fetchPriority={idx === 0 ? "high" : undefined}
                        decoding="async"
                        className="size-full object-cover"
                      />
                    </picture>
                  ) : null}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/10 md:bg-gradient-to-l md:from-black/72 md:via-black/32 md:to-transparent"
                  />
                  <div className="relative z-10 flex h-full flex-col justify-end p-5 text-[var(--sf-color-text-inverted,#FFFFFF)] md:max-w-[560px] md:justify-center md:p-9 lg:p-11">
                    {slide.badge ? (
                      <span className="mb-2 inline-flex w-fit items-center rounded-full bg-[var(--sf-color-surface,#FFFFFF)]/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                        {slide.badge}
                      </span>
                    ) : null}
                    <HeadingTag className="text-[21px] font-extrabold leading-[1.22] tracking-tight sm:text-[26px] md:text-[38px]">
                      {slide.title}
                    </HeadingTag>
                    {slide.subtitle ? (
                      <p className="mt-1.5 line-clamp-2 max-w-[42ch] text-[12.5px] leading-relaxed text-white/85 md:mt-3 md:text-[15px]">
                        {slide.subtitle}
                      </p>
                    ) : null}
                    {slide.ctaLabel ? (
                      <div className="mt-3.5 md:mt-6">
                        <button
                          type="button"
                          onClick={() => handleCta(slide.ctaHref)}
                          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-5 py-2 text-[13px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#0B4640)] active:scale-[0.98] md:min-h-11 md:px-6 md:text-[14px]"
                        >
                          {slide.ctaLabel}
                          <RuneArrowLeftIcon className="size-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {slides.length > 1 ? (
            <>
              <span
                dir="ltr"
                aria-live="polite"
                className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs"
              >
                {current + 1} / {slides.length}
              </span>
              <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5">
                <button type="button" onClick={() => goTo(current - 1)} aria-label="الشريحة السابقة" className={NAV_BTN}>
                  <RuneChevronRightIcon className="size-4" />
                </button>
                <button type="button" onClick={() => goTo(current + 1)} aria-label="الشريحة التالية" className={NAV_BTN}>
                  <RuneChevronLeftIcon className="size-4" />
                </button>
              </div>
              <div className="absolute bottom-3.5 right-4 z-20 flex items-center gap-1.5">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goTo(idx)}
                    aria-label={`الشريحة ${idx + 1}`}
                    aria-current={idx === current ? "true" : undefined}
                    className={`h-1.5 rounded-full transition-all ${idx === current ? "w-6 bg-white" : "w-2 bg-white/45 hover:bg-white/70"}`}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
