import type { CSSProperties } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import {
  SHOWCASE_WRAP,
  scrollToShowcaseTarget,
  str,
  type ShowcaseProduct,
} from "./types";

export function ShowcaseHero({
  section,
  storeName,
  fallbackProduct,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  fallbackProduct?: ShowcaseProduct;
  style?: CSSProperties;
}) {
  const eyebrow = str(section.settings.eyebrow);
  const title = str(section.settings.title, storeName);
  const subtitle = str(section.settings.subtitle);
  const ctaLabel = str(section.settings.ctaLabel, "تصفح المنتجات");
  const heroImage =
    str(section.settings.imageUrl) || fallbackProduct?.images[0]?.url || "";

  return (
    <section
      style={style}
      className="overflow-hidden bg-[var(--sf-color-background,#FFFFFF)]"
    >
      <div
        className={`${SHOWCASE_WRAP} grid items-center gap-8 py-10 sm:py-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12`}
      >
        <div className="space-y-4">
          {eyebrow ? (
            <p className="text-[20px] font-black tracking-tight text-[var(--sf-color-text,#0F172A)] sm:text-[26px]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="max-w-[16ch] text-[34px] font-black leading-[1.18] tracking-tight text-[var(--sf-color-primary,#D62828)] sm:text-[52px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="max-w-[46ch] text-[14.5px] leading-8 text-[var(--sf-color-text-muted,#475569)] sm:text-[16px]">
              {subtitle}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => scrollToShowcaseTarget("showcase-featured")}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[image:var(--sf-brand-fill,linear-gradient(var(--sf-color-primary,#D62828),var(--sf-color-primary,#D62828)))] bg-[var(--sf-color-primary,#D62828)] px-8 py-3 text-[15px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-[0_14px_30px_-14px_rgba(214,40,40,0.65)] transition hover:bg-none hover:bg-[var(--sf-color-primary-hover,#B31F1F)]"
            >
              {ctaLabel}
              <ArrowLeft className="size-4" />
            </button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[520px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-3 -left-3 h-2/3 w-2/3 rounded-[var(--sf-radius-lg,20px)] bg-[var(--sf-color-accent,#003049)] opacity-10"
          />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] sm:aspect-[5/4]">
            {heroImage ? (
              <ResponsiveImage
                src={heroImage}
                alt={title}
                sizes="(max-width: 1024px) 100vw, 520px"
                loading="eager"
                fetchPriority={LCP_FETCH_PRIORITY}
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <div className="grid size-full place-items-center p-8 text-center">
                <div className="space-y-3">
                  <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--sf-color-accent,#003049)] text-[var(--sf-color-text-inverted,#FFFFFF)]">
                    <Sparkles className="size-6" />
                  </span>
                  <p className="text-[15px] font-extrabold text-[var(--sf-color-text,#0F172A)]">
                    {storeName}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
