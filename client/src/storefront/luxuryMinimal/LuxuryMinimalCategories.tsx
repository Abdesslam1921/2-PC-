import type { CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import {
  stripLegacyDefaultCategoryItems,
  type PublicCategory,
} from "@/storefront/sectionData";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { LUXURY_DEMO_CATEGORIES } from "./demoData";
import { LUXURY_WRAP, scrollToLuxuryTarget, str } from "./types";

interface LuxuryCategoryTile {
  id: string;
  name: string;
  imageUrl?: string;
  slug?: string;
  isDemo?: true;
}

export type LuxuryPublicCategory = PublicCategory & {
  productCount?: number;
};

export function nonEmptyLuxuryCategories(
  categories: LuxuryPublicCategory[]
): LuxuryPublicCategory[] {
  return categories.filter(cat =>
    typeof cat.productCount === "number" ? cat.productCount > 0 : true
  );
}

function buildTiles(
  section: StorefrontSection,
  publicCategories: LuxuryPublicCategory[],
  collections: string[],
  isDemoMode: boolean
): LuxuryCategoryTile[] {
  const realCategories = nonEmptyLuxuryCategories(publicCategories);
  const merchantItems = stripLegacyDefaultCategoryItems(section.items ?? []);
  const byName = new Map(
    merchantItems.map(item => [item.name.trim().toLowerCase(), item])
  );

  if (realCategories.length > 0) {
    const mapped: LuxuryCategoryTile[] = realCategories.map(cat => {
      const match = byName.get(cat.name.trim().toLowerCase());
      return {
        id: String(cat.id),
        name: cat.name,
        slug: cat.slug,
        imageUrl: match?.imageUrl || cat.imageUrl || undefined,
      };
    });
    if (isDemoMode) {
      const seen = new Set(mapped.map(t => t.name.trim().toLowerCase()));
      for (const demo of LUXURY_DEMO_CATEGORIES) {
        if (!seen.has(demo.name.trim().toLowerCase())) {
          mapped.push({ ...demo });
        }
      }
    }
    return mapped;
  }

  if (collections.length > 0) {
    const mapped: LuxuryCategoryTile[] = collections.map(name => {
      const match = byName.get(name.trim().toLowerCase());
      return {
        id: name,
        name,
        imageUrl: match?.imageUrl || undefined,
      };
    });
    if (isDemoMode) {
      const seen = new Set(mapped.map(t => t.name.trim().toLowerCase()));
      for (const demo of LUXURY_DEMO_CATEGORIES) {
        if (!seen.has(demo.name.trim().toLowerCase())) {
          mapped.push({ ...demo });
        }
      }
    }
    return mapped;
  }

  if (isDemoMode) {
    return LUXURY_DEMO_CATEGORIES.map(item => ({ ...item }));
  }

  return [];
}

export function LuxuryMinimalCategories({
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
  publicCategories: LuxuryPublicCategory[];
  collections: string[];
  loading: boolean;
  isDemoMode: boolean;
  onOpenCategory: (slug: string) => void;
  onSelectCategory: (name: string) => void;
  style?: CSSProperties;
}) {
  if (loading) return null;

  const tiles = buildTiles(section, publicCategories, collections, isDemoMode);
  if (tiles.length === 0) return null;

  const title = str(section.settings.title, "الفئات").trim();
  const subtitle = str(section.settings.subtitle).trim();

  return (
    <section
      id="luxury-categories"
      style={style}
      className="border-t border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] py-10 sm:py-14 lg:py-20"
    >
      <div className={LUXURY_WRAP}>
        {title || subtitle ? (
          <div className="mb-6 border-b border-[var(--sf-color-border,#E5E1D8)] pb-4 sm:mb-9">
            {title ? (
              <h2 className="text-[20px] font-semibold tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[26px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1.5 text-[13px] text-[var(--sf-color-text-muted,#5C5852)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {tiles.map(tile => (
            <button
              key={tile.id}
              type="button"
              onClick={() => {
                if (tile.slug) onOpenCategory(tile.slug);
                else {
                  onSelectCategory(tile.name);
                  scrollToLuxuryTarget("luxury-grid");
                }
              }}
              className="group flex h-full flex-col overflow-hidden bg-transparent text-right transition-colors"
            >
              {tile.imageUrl ? (
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-transparent">
                  <ResponsiveImage
                    src={tile.imageUrl}
                    alt={tile.name}
                    sizes="(max-width: 640px) 50vw, 25vw"
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  {tile.isDemo ? (
                    <span className="absolute left-2 top-2 rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-surface-raised,#111111)]/85 px-1.5 py-0.5 text-[10px] font-medium text-[var(--sf-color-text-inverted,#FFFFFF)]">
                      تجريبي
                    </span>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-auto flex items-center justify-between gap-2 border-b border-[var(--sf-color-border,#E5E1D8)] py-3 transition-colors group-hover:border-[var(--sf-color-primary,#111111)]">
                <span className="truncate text-[13.5px] font-medium text-[var(--sf-color-text,#111111)]">
                  {tile.name}
                </span>
                <ArrowLeft
                  className="size-4 shrink-0 text-[var(--sf-color-text-muted,#5C5852)] transition-transform group-hover:-translate-x-0.5 group-hover:text-[var(--sf-color-primary,#111111)]"
                  strokeWidth={1.6}
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
