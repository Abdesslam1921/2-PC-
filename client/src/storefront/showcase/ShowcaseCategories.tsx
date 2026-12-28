import type { CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { categoryTiles, type PublicCategory } from "@/storefront/sectionData";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { SHOWCASE_WRAP, str } from "./types";

export function ShowcaseCategories({
  section,
  publicCategories,
  collections,
  loading,
  onOpenCategory,
  onFilterSearch,
  style,
}: {
  section: StorefrontSection;
  publicCategories: PublicCategory[];
  collections: string[];
  loading: boolean;
  onOpenCategory: (slug: string) => void;
  onFilterSearch: (name: string) => void;
  style?: CSSProperties;
}) {
  const tiles = categoryTiles(section, publicCategories, collections, loading);
  const title = str(section.settings.title, "تسوق حسب الفئة");
  const subtitle = str(section.settings.subtitle);

  return (
    <section
      id="showcase-categories"
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-6">
          <h2 className="text-[22px] font-black tracking-tight text-[var(--sf-color-text,#0F172A)] sm:text-[30px]">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-[13.5px] text-[var(--sf-color-text-muted,#475569)]">
              {subtitle}
            </p>
          ) : null}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map(idx => (
              <div
                key={idx}
                className="h-[132px] animate-pulse rounded-[var(--sf-radius-lg,20px)] bg-[var(--sf-color-surface-muted,#EDF2F4)]"
              />
            ))}
          </div>
        ) : tiles.length ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {tiles.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  item.slug
                    ? onOpenCategory(item.slug)
                    : onFilterSearch(item.name)
                }
                className="group relative flex min-h-[132px] items-end justify-between overflow-hidden rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] p-4 text-right transition hover:-translate-y-0.5 hover:border-[var(--sf-color-primary,#D62828)]"
                style={
                  !item.imageUrl && item.bg
                    ? { background: item.bg }
                    : undefined
                }
              >
                {item.imageUrl ? (
                  <>
                    <ResponsiveImage
                      src={item.imageUrl}
                      alt=""
                      sizes="(max-width: 640px) 50vw, 25vw"
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,23,42,0.72),rgba(15,23,42,0.08)_60%)]"
                    />
                  </>
                ) : (
                  <span
                    aria-hidden="true"
                    className={`absolute left-3 top-3 size-2.5 rounded-full ${
                      idx % 2 === 0
                        ? "bg-[var(--sf-color-primary,#D62828)]"
                        : "bg-[var(--sf-color-accent,#003049)]"
                    }`}
                  />
                )}
                <span
                  className={`relative z-10 text-[15px] font-black ${
                    item.imageUrl
                      ? "text-[var(--sf-color-text-inverted,#FFFFFF)]"
                      : "text-[var(--sf-color-text,#0F172A)]"
                  }`}
                >
                  {item.name}
                </span>
                <ArrowLeft
                  className={`relative z-10 size-4 shrink-0 transition group-hover:-translate-x-1 ${
                    item.imageUrl
                      ? "text-[var(--sf-color-text-inverted,#FFFFFF)]"
                      : "text-[var(--sf-color-primary,#D62828)]"
                  }`}
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[var(--sf-radius-lg,20px)] border border-dashed border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] p-6 text-center text-sm text-[var(--sf-color-text-muted,#475569)]">
            ستظهر فئات متجرك هنا تلقائيًا عند إضافتها.
          </div>
        )}
      </div>
    </section>
  );
}
