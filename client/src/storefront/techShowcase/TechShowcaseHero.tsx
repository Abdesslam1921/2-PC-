import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import {
  isSafeCtaHref,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import {
  stripTechDemoAssetUrl,
  TECH_DEMO_CATEGORIES,
  TECH_DEMO_HERO_SLIDES,
} from "./demoData";
import { scrollToTechTarget, str, TECH_WRAP } from "./types";

interface TechHeroSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  desktopUrl: string;
  mobileUrl: string;
  ctaLabel: string;
  ctaHref: string;
}

export function TechShowcaseHero({
  section,
  isDemoMode,
  onNavigate,
  onSelectCategory,
  style,
}: {
  section: StorefrontSection;
  isDemoMode: boolean;
  onNavigate: (href: string) => void;
  onSelectCategory?: (name: string) => void;
  style?: CSSProperties;
}) {
  const [active, setActive] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});

  const slides = useMemo<TechHeroSlide[]>(() => {
    const rawItems = section.items ?? [];
    if (rawItems.length > 0) {
      return rawItems.map((item, idx) => {
        const dUrl = stripTechDemoAssetUrl(item.imageUrl, isDemoMode);
        const mUrl = stripTechDemoAssetUrl(item.mobileImageUrl, isDemoMode);
        return {
          id: item.id || `slide-${idx}`,
          badge: str(item.badge).trim(),
          title: str(item.name).trim(),
          subtitle: str(item.text).trim(),
          desktopUrl: dUrl || mUrl,
          mobileUrl: mUrl || dUrl,
          ctaLabel: str(item.ctaLabel, "تسوّق الآن").trim(),
          ctaHref: str(item.ctaHref, "#tech-grid").trim(),
        };
      });
    }
    if (isDemoMode) {
      return TECH_DEMO_HERO_SLIDES.map(s => ({
        id: s.id,
        badge: s.badge,
        title: s.name,
        subtitle: s.text,
        desktopUrl: s.imageUrl,
        mobileUrl: s.mobileImageUrl,
        ctaLabel: s.ctaLabel,
        ctaHref: s.ctaHref,
      }));
    }
    return [
      {
        id: "hero-single",
        badge: str(section.settings.eyebrow).trim(),
        title: str(section.settings.title, "تقنية عملية ليومك").trim(),
        subtitle: str(section.settings.subtitle).trim(),
        desktopUrl: stripTechDemoAssetUrl(str(section.settings.imageUrl), false),
        mobileUrl: stripTechDemoAssetUrl(str(section.settings.imageUrl), false),
        ctaLabel: str(section.settings.ctaLabel, "استكشف المنتجات").trim(),
        ctaHref: "#tech-grid",
      },
    ];
  }, [section, isDemoMode]);

  const visualSlides = useMemo(
    () =>
      slides.filter(s => {
        const dOk = Boolean(s.desktopUrl && !failedUrls[s.desktopUrl]);
        const mOk = Boolean(s.mobileUrl && !failedUrls[s.mobileUrl]);
        return dOk || mOk;
      }),
    [slides, failedUrls]
  );

  useEffect(() => {
    if (active >= visualSlides.length && visualSlides.length > 0) {
      setActive(0);
    }
  }, [active, visualSlides.length]);

  const handleAction = (href: string) => {
    const clean = href.trim();
    if (!clean || !isSafeCtaHref(clean)) {
      scrollToTechTarget("tech-grid");
      return;
    }
    if (clean.startsWith("#")) {
      const targetId = clean.slice(1);
      if (targetId.startsWith("tech-cat-") && onSelectCategory) {
        const catId = targetId.slice("tech-".length);
        const matched = TECH_DEMO_CATEGORIES.find(c => c.id === catId);
        if (matched) {
          onSelectCategory(matched.name);
          scrollToTechTarget("tech-grid");
          return;
        }
      }
      scrollToTechTarget(targetId);
      return;
    }
    if (clean.startsWith("/")) {
      onNavigate(clean);
      return;
    }
    window.open(clean, "_blank", "noopener,noreferrer");
  };

  if (visualSlides.length === 0) {
    const fallback = slides[0] ?? {
      badge: str(section.settings.eyebrow).trim(),
      title: str(section.settings.title, "أجهزة وإكسسوارات تقنية").trim(),
      subtitle: str(section.settings.subtitle).trim(),
      ctaLabel: str(section.settings.ctaLabel, "تصفّح المنتجات").trim(),
      ctaHref: "#tech-grid",
    };
    return (
      <section
        data-hero-mode="compact-text"
        style={style}
        className="relative overflow-hidden border-b border-[var(--sf-color-border,#DCE3EE)] bg-[linear-gradient(145deg,#0B1220_0%,#111D35_65%,#162849_100%)] py-10 text-white sm:py-14"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className={`${TECH_WRAP} relative z-10 max-w-2xl text-right`}>
          {fallback.badge ? (
            <span className="inline-flex rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-[11px] font-bold text-blue-200">
              {fallback.badge}
            </span>
          ) : null}
          <h1 className="mt-3 text-[28px] font-black leading-[1.18] tracking-tight text-white [text-wrap:balance] sm:text-[40px]">
            {fallback.title}
          </h1>
          {fallback.subtitle ? (
            <p className="mt-2.5 text-[14px] leading-7 text-slate-300">
              {fallback.subtitle}
            </p>
          ) : null}
          {fallback.ctaLabel ? (
            <div className="mt-6">
              <button
                type="button"
                onClick={() => handleAction(fallback.ctaHref)}
                className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sf-color-accent,#1D4ED8)] px-7 text-[13px] font-bold text-white transition hover:opacity-90 active:scale-[0.98]"
              >
                <span>{fallback.ctaLabel}</span>
                <ArrowLeft className="size-4" strokeWidth={2.2} />
              </button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  const current = visualSlides[Math.min(active, visualSlides.length - 1)];
  const desktopSrc =
    current.desktopUrl && !failedUrls[current.desktopUrl]
      ? current.desktopUrl
      : current.mobileUrl;
  const mobileSrc =
    current.mobileUrl && !failedUrls[current.mobileUrl]
      ? current.mobileUrl
      : current.desktopUrl;
  const slideCount = visualSlides.length;

  return (
    <section
      data-hero-mode="slider"
      style={style}
      className="relative w-full overflow-hidden bg-[#0B1220] text-white"
    >
      <div className="relative h-[460px] w-full sm:h-[520px] lg:h-[580px]">
        <picture>
          {desktopSrc ? (
            <source media="(min-width: 768px)" srcSet={desktopSrc} />
          ) : null}
          <img
            src={mobileSrc || desktopSrc}
            alt={current.title || "صورة تقنية"}
            loading={active === 0 ? "eager" : "lazy"}
            fetchPriority={active === 0 ? LCP_FETCH_PRIORITY : undefined}
            decoding={active === 0 ? "sync" : "async"}
            onError={() => {
              const failing = mobileSrc || desktopSrc;
              if (!failing) return;
              setFailedUrls(prev =>
                prev[failing] ? prev : { ...prev, [failing]: true }
              );
            }}
            className="size-full object-cover object-center text-transparent"
          />
        </picture>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1220]/95 via-[#0B1220]/45 to-transparent md:bg-gradient-to-l md:from-[#0B1220]/92 md:via-[#0B1220]/50 md:to-transparent"
        />

        <div
          className={`${TECH_WRAP} absolute inset-0 flex flex-col justify-end pb-14 text-right md:justify-center md:pb-0`}
        >
          <div className="max-w-lg">
            {current.badge ? (
              <span className="inline-flex items-center rounded-full border border-blue-400/35 bg-blue-600/25 px-3 py-1 text-[11px] font-bold text-blue-100 backdrop-blur-xs">
                {current.badge}
              </span>
            ) : null}
            <h1 className="mt-3 text-[30px] font-black leading-[1.15] tracking-tight text-white [text-wrap:balance] sm:text-[42px] lg:text-[52px]">
              {current.title}
            </h1>
            {current.subtitle ? (
              <p className="mt-3 max-w-md text-[13.5px] leading-7 text-slate-200 sm:text-[15px]">
                {current.subtitle}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-cta-href={current.ctaHref}
                onClick={() => handleAction(current.ctaHref)}
                className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-[13px] font-extrabold text-[#0B1220] transition hover:bg-blue-50 active:scale-[0.98]"
              >
                <span>{current.ctaLabel || "تسوّق الآن"}</span>
                <ArrowLeft className="size-4" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                data-cta-href="#tech-categories"
                onClick={() => scrollToTechTarget("tech-categories")}
                className="btn-press inline-flex min-h-11 items-center rounded-full border border-white/35 bg-white/10 px-6 text-[13px] font-bold text-white backdrop-blur-xs transition hover:bg-white/20 active:scale-[0.98]"
              >
                تصفّح الفئات
              </button>
            </div>
          </div>
        </div>

        {slideCount > 1 ? (
          <>
            <span
              dir="ltr"
              className="absolute left-4 top-4 rounded-full bg-[#0B1220]/70 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs sm:left-8 sm:top-6"
            >
              {active + 1} / {slideCount}
            </span>
            <div className={`${TECH_WRAP} absolute inset-x-0 bottom-4 flex items-center justify-between gap-3`}>
              <div className="flex items-center gap-1.5">
                {visualSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`الشريحة ${idx + 1}`}
                    onClick={() => setActive(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === active
                        ? "w-8 bg-white"
                        : "w-3 bg-white/40 hover:bg-white/65"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="الشريحة السابقة"
                  onClick={() =>
                    setActive(prev => (prev - 1 + slideCount) % slideCount)
                  }
                  className="grid size-9 place-items-center rounded-full border border-white/25 bg-[#0B1220]/65 text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  <ChevronRight className="size-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  aria-label="الشريحة التالية"
                  onClick={() => setActive(prev => (prev + 1) % slideCount)}
                  className="grid size-9 place-items-center rounded-full border border-white/25 bg-[#0B1220]/65 text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  <ChevronLeft className="size-4" strokeWidth={2.2} />
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
