import { useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import {
  isSafeCtaHref,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { ATHLETIC_DEMO_HERO_SLIDES, stripDemoAssetUrl } from "./demoData";
import {
  ATHLETIC_WRAP,
  scrollToAthleticTarget,
  str,
  type AthleticProduct,
} from "./types";

interface AthleticHeroSlide {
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
  fallbackProduct: AthleticProduct | undefined,
  allowDemoImages: boolean
): AthleticHeroSlide[] {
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
        ? ATHLETIC_DEMO_HERO_SLIDES
        : [];
  const fallbackImg = allowDemoImages
    ? stripDemoAssetUrl(fallbackProduct?.images[0]?.url, allowDemoImages)
    : "";

  if (sourceItems.length > 0) {
    return sourceItems.map((item, idx) => {
      const desktop = stripDemoAssetUrl(item.imageUrl, allowDemoImages);
      const mobile = stripDemoAssetUrl(item.mobileImageUrl, allowDemoImages);
      const hasCustomOrDemo = Boolean(desktop || mobile);
      const imgDesktop = hasCustomOrDemo
        ? desktop || mobile
        : idx === 0
          ? fallbackImg
          : "";
      const imgMobile = hasCustomOrDemo
        ? mobile || desktop
        : idx === 0
          ? fallbackImg
          : "";
      return {
        id: item.id,
        badge: str(item.badge).trim(),
        title: str(item.name, "حركة بلا حدود. أداء كل يوم.").trim(),
        subtitle: str(item.text).trim(),
        ctaLabel: str(item.ctaLabel, "تسوّق الآن").trim(),
        ctaHref: str(item.ctaHref, "#athletic-grid").trim(),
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
      title: str(section.settings.title, "حركة بلا حدود. أداء كل يوم.").trim(),
      subtitle: str(section.settings.subtitle).trim(),
      ctaLabel: str(section.settings.ctaLabel, "تسوّق الآن").trim(),
      ctaHref: str(section.settings.ctaHref, "#athletic-grid").trim(),
      desktopImage: singleImg,
      mobileImage: singleImg,
    },
  ];
}

export function AthleticEditorialHero({
  section,
  fallbackProduct,
  isDemoMode,
  onNavigate,
  style,
}: {
  section: StorefrontSection;
  fallbackProduct?: AthleticProduct;
  isDemoMode: boolean;
  onNavigate: (href: string) => void;
  style?: CSSProperties;
}) {
  const slides = buildSlides(section, fallbackProduct, isDemoMode);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const current = Math.min(activeIndex, Math.max(0, slides.length - 1));
  const markFailed = (url: string) => {
    if (!url) return;
    setFailedUrls(prev => (prev[url] ? prev : { ...prev, [url]: true }));
  };
  const usableSlides = slides.map(s => ({
    ...s,
    desktopImage:
      s.desktopImage && !failedUrls[s.desktopImage] ? s.desktopImage : "",
    mobileImage:
      s.mobileImage && !failedUrls[s.mobileImage] ? s.mobileImage : "",
  }));
  const hasAnyImage = usableSlides.some(s =>
    Boolean(s.desktopImage || s.mobileImage)
  );

  const goTo = (index: number) => {
    if (slides.length <= 1) return;
    const next = (index + slides.length) % slides.length;
    setActiveIndex(next);
    const child = trackRef.current?.children[next] as HTMLElement | undefined;
    if (child && typeof child.scrollIntoView === "function") {
      child.scrollIntoView({
        behavior: "smooth",
        inline: "start",
        block: "nearest",
      });
    }
  };

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
    if (idx >= 0 && idx < slides.length && idx !== activeIndex) {
      setActiveIndex(idx);
    }
  };

  const handleCta = (rawHref: string) => {
    const href = rawHref.trim();
    if (!href || !isSafeCtaHref(href)) {
      scrollToAthleticTarget("athletic-grid");
      return;
    }
    if (href.startsWith("#")) {
      scrollToAthleticTarget(href.slice(1));
      return;
    }
    if (href.startsWith("/")) {
      onNavigate(href);
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
  };

  if (!hasAnyImage) {
    const slide = usableSlides[0];
    return (
      <section
        style={style}
        data-hero-mode="compact-text"
        className="border-b border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] py-8 sm:py-12"
      >
        <div className={`${ATHLETIC_WRAP} max-w-[680px] text-center`}>
          {slide.badge ? (
            <span className="inline-flex rounded-full bg-[var(--sf-color-accent,#C83214)] px-3 py-1 text-[11px] font-extrabold text-white">
              {slide.badge}
            </span>
          ) : null}
          <h1 className="mt-3 text-[26px] font-black leading-[1.22] tracking-tight text-[var(--sf-color-text,#111111)] [text-wrap:balance] sm:text-[38px] lg:text-[44px]">
            {slide.title}
          </h1>
          {slide.subtitle ? (
            <p className="mx-auto mt-2.5 max-w-[46ch] text-[14px] font-medium leading-[1.7] text-[var(--sf-color-text-muted,#59595E)] sm:text-[15.5px]">
              {slide.subtitle}
            </p>
          ) : null}
          {slide.ctaLabel ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => handleCta(slide.ctaHref)}
                className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] px-7 py-2.5 text-[13.5px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)] active:scale-[0.98]"
              >
                <span>{slide.ctaLabel}</span>
                <ArrowLeft className="size-4" strokeWidth={2.2} />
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
      data-hero-mode="slider"
      className="relative w-full overflow-hidden bg-[var(--sf-color-surface-raised,#111111)]"
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {usableSlides.map((slide, idx) => {
          const HeadingTag = idx === 0 ? "h1" : "h2";
          const imgSrc = slide.mobileImage || slide.desktopImage;
          return (
            <div
              key={slide.id}
              data-slide-index={idx}
              data-active={idx === current ? "true" : "false"}
              className="relative h-[460px] w-full shrink-0 snap-start overflow-hidden bg-[var(--sf-color-surface-raised,#111111)] sm:h-[520px] lg:h-[600px]"
            >
              {imgSrc ? (
                <picture className="absolute inset-0 block size-full">
                  {slide.desktopImage ? (
                    <source
                      media="(min-width: 768px)"
                      srcSet={slide.desktopImage}
                    />
                  ) : null}
                  <img
                    src={imgSrc}
                    alt={slide.title}
                    width={1440}
                    height={810}
                    loading={idx === 0 ? "eager" : "lazy"}
                    fetchPriority={idx === 0 ? LCP_FETCH_PRIORITY : undefined}
                    decoding="async"
                    onError={() => {
                      markFailed(slide.desktopImage);
                      markFailed(slide.mobileImage);
                    }}
                    className="size-full object-cover object-center"
                  />
                </picture>
              ) : null}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/38 to-black/10 md:bg-gradient-to-l md:from-black/78 md:via-black/32 md:to-transparent"
              />
              <div
                className={`${ATHLETIC_WRAP} relative z-10 flex h-full flex-col justify-end pb-16 pt-8 text-white md:justify-center md:pb-14`}
              >
                <div className="max-w-[640px] text-right">
                  {slide.badge ? (
                    <span className="inline-flex items-center rounded-full bg-[var(--sf-color-accent,#C83214)] px-3 py-1 text-[11px] font-extrabold text-white">
                      {slide.badge}
                    </span>
                  ) : null}
                  <HeadingTag className="mt-3 text-[28px] font-black leading-[1.2] tracking-tight [text-wrap:balance] sm:text-[42px] lg:text-[52px]">
                    {slide.title}
                  </HeadingTag>
                  {slide.subtitle ? (
                    <p className="mt-3 line-clamp-2 max-w-[44ch] text-[14.5px] font-medium leading-7 text-white/90 sm:text-[16.5px]">
                      {slide.subtitle}
                    </p>
                  ) : null}
                  <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7">
                    {slide.ctaLabel ? (
                      <button
                        type="button"
                        onClick={() => handleCta(slide.ctaHref)}
                        className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-7 py-2.5 text-[13.5px] font-extrabold text-[#111111] transition hover:bg-white/90 active:scale-[0.98]"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowLeft className="size-4" strokeWidth={2.2} />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => scrollToAthleticTarget("athletic-categories")}
                      className="btn-press inline-flex min-h-11 items-center rounded-full border border-white/60 bg-white/15 px-6 py-2.5 text-[13.5px] font-bold text-white backdrop-blur-xs transition hover:bg-white/25 active:scale-[0.98]"
                    >
                      استكشف الفئات
                    </button>
                  </div>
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
            className="pointer-events-none absolute left-4 top-4 z-20 rounded-full bg-black/55 px-3 py-1 text-[11.5px] font-bold text-white backdrop-blur-xs sm:left-8 sm:top-6"
          >
            {current + 1} / {slides.length}
          </span>
          <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2 sm:bottom-6 sm:left-8">
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              aria-label="الشريحة السابقة"
              className="grid size-9 place-items-center rounded-full border border-white/35 bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/70"
            >
              <ChevronRight className="size-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              aria-label="الشريحة التالية"
              className="grid size-9 place-items-center rounded-full border border-white/35 bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/70"
            >
              <ChevronLeft className="size-4" strokeWidth={2.2} />
            </button>
          </div>
          <div className="absolute bottom-5 right-4 z-20 flex items-center gap-2 sm:bottom-7 sm:right-8 lg:right-12">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`الشريحة ${idx + 1}`}
                aria-current={idx === current ? "true" : undefined}
                className={`h-[3px] rounded-full transition-all ${
                  idx === current
                    ? "w-9 bg-white"
                    : "w-4 bg-white/45 hover:bg-white/75"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
