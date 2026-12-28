import type { CSSProperties } from "react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import {
  stripLegacyDefaultCategoryItems,
  type PublicCategory,
} from "@/storefront/sectionData";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { SHOWCASE_DEMO_CATEGORIES } from "./demoData";
import { RuneArrowLeftIcon } from "./runeIcons";
import { SHOWCASE_WRAP, scrollToShowcaseTarget, str } from "./types";

interface MergedTile {
  id: string;
  name: string;
  imageUrl?: string;
  bg?: string;
  slug?: string;
  isDemo?: true;
}

function buildCategoryTiles(
  section: StorefrontSection,
  publicCategories: PublicCategory[],
  collections: string[],
  isDemoMode: boolean
): MergedTile[] {
  const merchantItems = stripLegacyDefaultCategoryItems(section.items ?? []);
  const byName = new Map(
    merchantItems.map(item => [item.name.trim().toLowerCase(), item])
  );

  if (publicCategories.length > 0) {
    const used = new Set<string>();
    const merged: MergedTile[] = publicCategories.map(cat => {
      const key = cat.name.trim().toLowerCase();
      used.add(key);
      const match = byName.get(key);
      return {
        id: String(cat.id),
        name: cat.name,
        slug: cat.slug,
        imageUrl: match?.imageUrl || cat.imageUrl || undefined,
        bg: match?.bg,
      };
    });
    for (const item of merchantItems) {
      const key = item.name.trim().toLowerCase();
      if (!used.has(key)) {
        merged.push({
          id: item.id,
          name: item.name,
          imageUrl: item.imageUrl,
          bg: item.bg,
        });
      }
    }
    return merged;
  }

  if (merchantItems.length > 0) {
    return merchantItems.map(item => ({
      id: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
      bg: item.bg,
    }));
  }

  if (collections.length > 0) {
    return collections.map(name => ({ id: name, name }));
  }

  if (isDemoMode) {
    return SHOWCASE_DEMO_CATEGORIES.map(item => ({ ...item }));
  }

  return [];
}

export function ShowcaseCategories({
  section,
  publicCategories,
  collections,
  loading,
  isDemoMode,
  onOpenCategory,
  onSelectCategory,
  style,
}: {
  section: StorefrontSection;
  publicCategories: PublicCategory[];
  collections: string[];
  loading: boolean;
  isDemoMode: boolean;
  onOpenCategory: (slug: string) => void;
  onSelectCategory: (name: string) => void;
  style?: CSSProperties;
}) {
  const tiles = loading
    ? []
    : buildCategoryTiles(section, publicCategories, collections, isDemoMode);
  const title = str(section.settings.title, "تصفح حسب الفئة");
  const subtitle = str(section.settings.subtitle).trim();

  if (!loading && tiles.length === 0) return null;

  return (
    <section
      id="showcase-categories"
      style={style}
      className="bg-[var(--sf-color-background,#F6F6F4)] py-6 sm:py-9"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-4 sm:mb-6">
          <h2 className="text-[18px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)] sm:text-[22px]">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-[12.5px] text-[var(--sf-color-text-muted,#63636B)]">
              {subtitle}
            </p>
          ) : null}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[0, 1, 2, 3].map(idx => (
              <div
                key={idx}
                className="h-[116px] animate-pulse rounded-[14px] bg-[var(--sf-color-surface-muted,#F2F2EE)]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {tiles.map(tile => (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  if (tile.slug) onOpenCategory(tile.slug);
                  else {
                    onSelectCategory(tile.name);
                    scrollToShowcaseTarget("showcase-grid");
                  }
                }}
                className="group relative flex min-h-[116px] items-end justify-between overflow-hidden rounded-[14px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-3.5 text-right transition hover:border-[var(--sf-color-primary,#0F5C54)]/50 active:scale-[0.98] sm:min-h-[136px]"
                style={!tile.imageUrl && tile.bg ? { background: tile.bg } : undefined}
              >
                {tile.imageUrl ? (
                  <>
                    <ResponsiveImage
                      src={tile.imageUrl}
                      alt={tile.name}
                      sizes="(max-width: 640px) 50vw, 25vw"
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-[1.04]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
                    />
                  </>
                ) : null}
                {tile.isDemo ? (
                  <span className="absolute left-2.5 top-2.5 z-10 rounded-md bg-[var(--sf-color-surface-raised,#18181B)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sf-color-text-inverted,#FFFFFF)]">
                    تجريبي
                  </span>
                ) : null}
                <span
                  className={`relative z-10 text-[14px] font-bold ${
                    tile.imageUrl
                      ? "text-[var(--sf-color-text-inverted,#FFFFFF)]"
                      : "text-[var(--sf-color-text,#18181B)]"
                  }`}
                >
                  {tile.name}
                </span>
                <RuneArrowLeftIcon
                  className={`relative z-10 size-4 shrink-0 transition group-hover:-translate-x-0.5 ${
                    tile.imageUrl
                      ? "text-[var(--sf-color-text-inverted,#FFFFFF)]"
                      : "text-[var(--sf-color-primary,#0F5C54)]"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
