import type { CSSProperties } from "react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { RuneArrowLeftIcon } from "./runeIcons";
import {
  SHOWCASE_WRAP,
  scrollToShowcaseTarget,
  str,
  type ShowcaseProduct,
} from "./types";

export function ShowcasePromo({
  section,
  featuredProduct,
  style,
}: {
  section: StorefrontSection;
  featuredProduct?: ShowcaseProduct;
  style?: CSSProperties;
}) {
  const title = str(section.settings.title, "اختيارات مميزة").trim();
  const body = str(section.settings.body).trim();
  const ctaLabel = str(section.settings.ctaLabel, "تصفح الآن").trim();
  const imageUrl =
    str(section.settings.imageUrl).trim() ||
    featuredProduct?.images[0]?.url ||
    "";

  if (!title && !body) return null;

  return (
    <section
      style={style}
      className="bg-[var(--sf-color-background,#F6F6F4)] py-4 sm:py-6"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="grid min-h-[136px] grid-cols-[1.15fr_0.85fr] overflow-hidden rounded-[var(--sf-radius-lg,16px)] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] sm:min-h-[190px] md:grid-cols-[1.25fr_0.75fr] md:min-h-[216px]">
          <div className="flex flex-col justify-center p-4 sm:p-7 md:p-9">
            {title ? (
              <h2 className="text-[16px] font-bold leading-snug text-[var(--sf-color-text,#18181B)] sm:text-[22px] md:text-[26px]">
                {title}
              </h2>
            ) : null}
            {body ? (
              <p className="mt-1.5 line-clamp-2 max-w-[44ch] text-[12px] leading-relaxed text-[var(--sf-color-text-muted,#63636B)] sm:mt-2 sm:text-[14px]">
                {body}
              </p>
            ) : null}
            {ctaLabel ? (
              <div className="mt-3 sm:mt-5">
                <button
                  type="button"
                  onClick={() => scrollToShowcaseTarget("showcase-grid")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-4 py-1.5 text-[12px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#0B4640)] active:scale-[0.98] sm:min-h-10 sm:px-5 sm:text-[13px]"
                >
                  {ctaLabel}
                  <RuneArrowLeftIcon className="size-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="relative min-h-[136px] bg-[var(--sf-color-surface-muted,#F2F2EE)]">
            {imageUrl ? (
              <ResponsiveImage
                src={imageUrl}
                alt={title || "عرض مميز"}
                sizes="(max-width: 640px) 45vw, 420px"
                loading="lazy"
                className="size-full object-cover"
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
