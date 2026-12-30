import { useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import {
  isSafeCtaHref,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { LUXURY_DEMO_HERO_SLIDES, stripDemoAssetUrl } from "./demoData";
import {
  LUXURY_WRAP,
  scrollToLuxuryTarget,
  str,
  type LuxuryProduct,
} from "./types";

interface LuxuryHeroSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  desktopImage: string;
  mobileImage: string;
}

function buildSlides(
  section: StorefrontSection,
  fallbackProduct: LuxuryProduct | undefined,
  allowDemoImages: boolean
): LuxuryHeroSlide[] {
  const rawItems = section.items ?? [];
  const hasOnlyStrippedDemoSlides =
    !allowDemoImages &&
    rawItems.length > 0 &&
    rawItems.every(
      item =>
        (!item.imageUrl || item.imageUrl.trim().startsWith("/demo/")) &&
        (!item.mobileImageUrl || item.mobileImageUrl.trim().startsWith("/demo/"))
    );
  const sourceItems = hasOnlyStrippedDemoSlides
    ? rawItems.slice(0, 1)
    : rawItems.length > 0
      ? rawItems
      : allowDemoImages
        ? LUXURY_DEMO_HERO_SLIDES
        : [];
  const fallbackImg = stripDemoAssetUrl(
    fallbackProduct?.images[0]?.url,
    allowDemoImages
  );

  if (sourceItems.length > 0) {
    return sourceItems.map((item, idx) => {
      const desktop = stripDemoAssetUrl(item.imageUrl, allowDemoImages);
      const mobile = stripDemoAssetUrl(item.mobileImageUrl, allowDemoImages);
      const hasCustomOrDemo = Boolean(desktop || mobile);
      const imgDesktop = hasCustomOrDemo ? desktop || mobile : idx === 0 ? fallbackImg : "";
      const imgMobile = hasCustomOrDemo ? mobile || desktop : idx === 0 ? fallbackImg : "";
      return {
        id: item.id,
        badge: str(item.badge).trim(),
        title: str(item.name, "بساطة هادئة في كل تفصيل").trim(),
        subtitle: str(item.text).trim(),
        ctaLabel: str(item.ctaLabel, "تصفّح المجموعة").trim(),
        ctaHref: str(item.ctaHref, "#luxury-grid").trim(),
        desktopImage: imgDesktop,
        mobileImage: imgMobile,
      };
    });
  }

  const singleImg =
    stripDemoAssetUrl(str(section.settings.imageUrl), allowDemoImages) ||
    fallbackImg;

  return [
    {
      id: "hero-default",
      badge: str(section.settings.eyebrow).trim(),
      title: str(section.settings.title, "بساطة هادئة في كل تفصيل").trim(),
      subtitle: str(section.settings.subtitle).trim(),
      ctaLabel: str(section.settings.ctaLabel, "تصفّح المجموعة").trim(),
      ctaHref: str(section.settings.ctaHref, "#luxury-grid").trim(),
      desktopImage: singleImg,
      mobileImage: singleImg,
    },
  ];
}

export function LuxuryMinimalHero({
  section,
  fallbackProduct,
  isDemoMode,
  onNavigate,
  style,
}: {
  section: StorefrontSection;
  fallbackProduct?: LuxuryProduct;
  /** True only when merchant preview demo toggle is ON (`allowDemo && showDemo`). */
  isDemoMode: boolean;
  onNavigate: (href: string) => void;
  style?: CSSProperties;
}) {
  const slides = buildSlides(section, fallbackProduct, isDemoMode);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const current = Math.min(activeIndex, Math.max(0, slides.length - 1));
  const hasAnyImage = slides.some(s => Boolean(s.desktopImage || s.mobileImage));

  const goTo = (index: number) => {
    if (slides.length <= 1) return;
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

  const handleCta = (rawHref: string) => {
    const href = rawHref.trim();
    if (!href || !isSafeCtaHref(href)) {
      scrollToLuxuryTarget("luxury-grid");
      return;
    }
    if (href.startsWith("#")) {
      scrollToLuxuryTarget(href.slice(1));
      return;
    }
    if (href.startsWith("/")) {
      onNavigate(href);
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
  };

  if (!hasAnyImage) {
    const slide = slides[0];
    return (
      <section
        style={style}
        className="border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-background,#FAF9F6)] py-14 sm:py-20 lg:py-24"
      >
        <div className={`${LUXURY_WRAP} max-w-3xl text-center`}>
          {slide.badge ? (
            <p className="text-[11.5px] font-medium tracking-[0.14em] text-[var(--sf-color-accent,#7A5C38)]">
              {slide.badge}
            </p>
          ) : null}
          <h1 className="mt-3 text-[28px] font-semibold leading-[1.3] tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[40px] lg:text-[48px]">
            {slide.title}
          </h1>
          {slide.subtitle ? (
            <p className="mx-auto mt-4 max-w-2xl text-[14.5px] leading-[1.85] text-[var(--sf-color-text-muted,#5C5852)] sm:text-[16px]">
              {slide.subtitle}
            </p>
          ) : null}
          {slide.ctaLabel ? (
            <div className="mt-8">
              <button
                type="button"
                onClick={() => handleCta(slide.ctaHref)}
                className="btn-press inline-flex min-h-11 items-center gap-2.5 rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-primary,#111111)] px-7 py-3 text-[13.5px] font-medium text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2A2A2A)] active:scale-[0.98]"
              >
                <span>{slide.ctaLabel}</span>
                <ArrowLeft className="size-4" strokeWidth={1.6} />
              </button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      style={style}
      className="relative w-full overflow-hidden border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface-raised,#111111)]"
    >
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
              className="relative h-[420px] w-full shrink-0 snap-start overflow-hidden bg-[var(--sf-color-surface-raised,#111111)] sm:h-[480px] lg:h-[580px]"
            >
              {imgSrc ? (
                <picture className="absolute inset-0 block size-full">
                  {slide.desktopImage ? (
                    <source media="(min-width: 768px)" srcSet={slide.desktopImage} />
                  ) : null}
                  <img
                    src={imgSrc}
                    alt={slide.title}
                    width={1440}
                    height={900}
                    loading={idx === 0 ? "eager" : "lazy"}
                    fetchPriority={idx === 0 ? LCP_FETCH_PRIORITY : undefined}
                    decoding="async"
                    className="size-full object-cover"
                  />
                </picture>
              ) : null}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/32 to-black/10 md:bg-gradient-to-l md:from-black/68 md:via-black/28 md:to-transparent"
              />
              <div className={`${LUXURY_WRAP} relative z-10 flex h-full flex-col justify-end pb-12 pt-10 text-white md:justify-center md:pb-10`}>
                <div className="max-w-xl text-right">
                  {slide.badge ? (
                    <p className="text-[11px] font-medium tracking-[0.16em] text-white/85">
                      {slide.badge}
                    </p>
                  ) : null}
                  <HeadingTag className="mt-2.5 text-[28px] font-semibold leading-[1.24] tracking-tight sm:text-[38px] lg:text-[48px]">
                    {slide.title}
                  </HeadingTag>
                  {slide.subtitle ? (
                    <p className="mt-3 line-clamp-2 max-w-[44ch] text-[14px] leading-7 text-white/88 sm:text-[15.5px]">
                      {slide.subtitle}
                    </p>
                  ) : null}
                  {slide.ctaLabel ? (
                    <div className="mt-6 sm:mt-7">
                      <button
                        type="button"
                        onClick={() => handleCta(slide.ctaHref)}
                        className="btn-press inline-flex min-h-11 items-center gap-2.5 rounded-[var(--sf-radius-lg,2px)] bg-white px-7 py-3 text-[13px] font-semibold text-[#111111] transition hover:bg-white/90 active:scale-[0.98]"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowLeft className="size-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  ) : null}
                </div>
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
            className="pointer-events-none absolute left-4 top-4 z-20 rounded-[var(--sf-radius-lg,2px)] bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs"
          >
            {current + 1} / {slides.length}
          </span>
          <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5 sm:bottom-6 sm:left-6">
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              aria-label="الشريحة السابقة"
              className="grid size-9 place-items-center rounded-[var(--sf-radius-lg,2px)] bg-black/40 text-white backdrop-blur-xs transition hover:bg-black/65"
            >
              <ChevronRight className="size-4" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              aria-label="الشريحة التالية"
              className="grid size-9 place-items-center rounded-[var(--sf-radius-lg,2px)] bg-black/40 text-white backdrop-blur-xs transition hover:bg-black/65"
            >
              <ChevronLeft className="size-4" strokeWidth={1.6} />
            </button>
          </div>
          <div className="absolute bottom-5 right-4 z-20 flex items-center gap-2 sm:bottom-7 sm:right-6">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`الشريحة ${idx + 1}`}
                aria-current={idx === current ? "true" : undefined}
                className={`h-[2px] transition-all ${
                  idx === current ? "w-8 bg-white" : "w-4 bg-white/45 hover:bg-white/75"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
