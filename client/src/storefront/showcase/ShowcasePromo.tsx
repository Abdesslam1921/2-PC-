import type { CSSProperties } from "react";
import { ArrowLeft, Tag } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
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
  const title = str(section.settings.title, "عروض خاصة بأسعار مناسبة");
  const body = str(section.settings.body);
  const ctaLabel = str(section.settings.ctaLabel, "تصفح العروض");
  const imageUrl =
    str(section.settings.imageUrl) || featuredProduct?.images[0]?.url || "";

  if (!title && !body) return null;

  return (
    <section
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-16"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="relative pt-4 sm:pl-8 sm:pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-[36%] rounded-[var(--sf-radius-lg,20px)] bg-[var(--sf-color-accent,#003049)] sm:block"
          />

          <div className="relative grid items-center gap-8 rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] p-6 shadow-[0_20px_50px_-34px_rgba(15,23,42,0.3)] sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:p-12">
            <div className="space-y-4">
              <h2 className="max-w-[20ch] text-[24px] font-black leading-[1.22] text-[var(--sf-color-primary,#D62828)] sm:text-[36px]">
                {title}
              </h2>
              {body ? (
                <p className="max-w-[52ch] text-[14px] leading-8 text-[var(--sf-color-text-muted,#475569)] sm:text-[15px]">
                  {body}
                </p>
              ) : null}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => scrollToShowcaseTarget("showcase-grid")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[image:var(--sf-brand-fill,linear-gradient(var(--sf-color-primary,#D62828),var(--sf-color-primary,#D62828)))] bg-[var(--sf-color-primary,#D62828)] px-7 py-3 text-[14px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-none hover:bg-[var(--sf-color-primary-hover,#B31F1F)]"
                >
                  {ctaLabel}
                  <ArrowLeft className="size-4" />
                </button>
              </div>
            </div>

            <div className="mx-auto w-full max-w-[340px]">
              <div className="aspect-square overflow-hidden rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] shadow-sm">
                {imageUrl ? (
                  <ResponsiveImage
                    src={imageUrl}
                    alt={title}
                    sizes="(max-width: 1024px) 100vw, 340px"
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-[var(--sf-color-accent,#003049)] p-6 text-center text-[var(--sf-color-text-inverted,#FFFFFF)]">
                    <div className="space-y-3">
                      <Tag className="mx-auto size-9 opacity-90" />
                      <p className="text-[15px] font-extrabold">{ctaLabel}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
