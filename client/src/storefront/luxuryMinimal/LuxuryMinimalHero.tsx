import type { CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import {
  isSafeCtaHref,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { LUXURY_DEMO_HERO_IMAGE } from "./demoData";
import {
  LUXURY_WRAP,
  scrollToLuxuryTarget,
  str,
  type LuxuryProduct,
} from "./types";

export function LuxuryMinimalHero({
  section,
  fallbackProduct,
  isDemoMode,
  onNavigate,
  style,
}: {
  section: StorefrontSection;
  fallbackProduct?: LuxuryProduct;
  isDemoMode: boolean;
  onNavigate: (href: string) => void;
  style?: CSSProperties;
}) {
  const eyebrow = str(section.settings.eyebrow).trim();
  const title = str(section.settings.title, "بساطة هادئة في كل تفصيل").trim();
  const subtitle = str(section.settings.subtitle).trim();
  const ctaLabel = str(section.settings.ctaLabel, "تصفّح المجموعة").trim();
  const rawCtaHref = str(section.settings.ctaHref, "#luxury-grid").trim();
  const customImageUrl = str(section.settings.imageUrl).trim();
  const heroImageUrl =
    customImageUrl ||
    fallbackProduct?.images[0]?.url ||
    (isDemoMode ? LUXURY_DEMO_HERO_IMAGE : "");
  const heroAlt =
    fallbackProduct?.images[0]?.altText ||
    fallbackProduct?.title ||
    title;

  const handleCta = () => {
    if (!rawCtaHref || !isSafeCtaHref(rawCtaHref)) {
      scrollToLuxuryTarget("luxury-grid");
      return;
    }
    if (rawCtaHref.startsWith("#")) {
      scrollToLuxuryTarget(rawCtaHref.slice(1));
      return;
    }
    if (rawCtaHref.startsWith("/")) {
      onNavigate(rawCtaHref);
      return;
    }
    window.open(rawCtaHref, "_blank", "noopener,noreferrer");
  };

  return (
    <section
      style={style}
      className="border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-background,#FAF9F6)]"
    >
      <div
        className={`${LUXURY_WRAP} grid items-center gap-8 py-8 sm:gap-10 sm:py-12 lg:grid-cols-2 lg:gap-16 lg:py-16`}
      >
        <div className="order-2 max-w-xl text-right lg:order-1">
          {eyebrow ? (
            <p className="text-[11.5px] font-medium tracking-[0.14em] text-[var(--sf-color-accent,#7A5C38)]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="mt-3 text-[28px] font-semibold leading-[1.28] tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[38px] lg:text-[46px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-4 text-[14.5px] leading-[1.85] text-[var(--sf-color-text-muted,#5C5852)] sm:text-[15.5px]">
              {subtitle}
            </p>
          ) : null}
          {ctaLabel ? (
            <div className="mt-7 sm:mt-8">
              <button
                type="button"
                onClick={handleCta}
                className="btn-press inline-flex min-h-11 items-center gap-2.5 rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-primary,#111111)] px-7 py-3 text-[13.5px] font-medium text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2A2A2A)] active:scale-[0.98]"
              >
                <span>{ctaLabel}</span>
                <ArrowLeft className="size-4" strokeWidth={1.6} />
              </button>
            </div>
          ) : null}
        </div>

        {heroImageUrl ? (
          <div className="order-1 lg:order-2">
            <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] overflow-hidden rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface-muted,#F2F0EB)] p-4 sm:aspect-square sm:p-8 lg:max-w-none">
              <ResponsiveImage
                src={heroImageUrl}
                alt={heroAlt}
                sizes="(max-width: 1024px) 100vw, 50vw"
                loading="eager"
                fetchPriority={LCP_FETCH_PRIORITY}
                decoding="async"
                className="size-full object-contain"
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
