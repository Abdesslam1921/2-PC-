import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import {
  stripLegacyDefaultCategoryItems,
  type PublicCategory,
} from "@/storefront/sectionData";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { stripTechDemoAssetUrl, TECH_DEMO_CATEGORIES } from "./demoData";
import { TechShowcasePlaceholder } from "./TechShowcasePlaceholder";
import { scrollToTechTarget, str, TECH_WRAP, type TechProduct } from "./types";

interface TechCategoryTile {
  id: string;
  name: string;
  imageUrl?: string;
  slug?: string;
  isDemo?: true;
}

export type TechPublicCategory = PublicCategory & {
  productCount?: number;
};

export function nonEmptyTechCategories(
  categories: TechPublicCategory[]
): TechPublicCategory[] {
  return categories.filter(cat =>
    typeof cat.productCount === "number" ? cat.productCount > 0 : true
  );
}

function buildTiles(
  section: StorefrontSection,
  publicCategories: TechPublicCategory[],
  collections: string[],
  isDemoMode: boolean
): TechCategoryTile[] {
  const realCategories = nonEmptyTechCategories(publicCategories);
  const merchantItems = stripLegacyDefaultCategoryItems(section.items ?? []);
  const byName = new Map(
    merchantItems.map(item => [item.name.trim().toLowerCase(), item])
  );

  if (realCategories.length > 0) {
    const mapped: TechCategoryTile[] = realCategories.map(cat => {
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
      for (const demo of TECH_DEMO_CATEGORIES) {
        if (!seen.has(demo.name.trim().toLowerCase())) {
          mapped.push({ ...demo });
        }
      }
    }
    return mapped;
  }

  if (collections.length > 0) {
    const mapped: TechCategoryTile[] = collections.map(name => {
      const match = byName.get(name.trim().toLowerCase());
      return {
        id: name,
        name,
        imageUrl: match?.imageUrl || undefined,
      };
    });
    if (isDemoMode) {
      const seen = new Set(mapped.map(t => t.name.trim().toLowerCase()));
      for (const demo of TECH_DEMO_CATEGORIES) {
        if (!seen.has(demo.name.trim().toLowerCase())) {
          mapped.push({ ...demo });
        }
      }
    }
    return mapped;
  }

  if (isDemoMode) {
    return TECH_DEMO_CATEGORIES.map(item => ({ ...item }));
  }

  return [];
}

function resolveTileImageCandidates(
  tile: TechCategoryTile,
  products: TechProduct[],
  isDemoMode: boolean,
  failedUrls: Record<string, true>,
  brokenImageUrls?: Record<string, true>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const pushUrl = (raw: string | undefined | null) => {
    if (!raw) return;
    const cleaned = stripTechDemoAssetUrl(raw.trim(), isDemoMode);
    if (!cleaned || seen.has(cleaned)) return;
    if (failedUrls[cleaned] || brokenImageUrls?.[cleaned]) return;
    seen.add(cleaned);
    out.push(cleaned);
  };

  pushUrl(tile.imageUrl);

  const numericId = /^\d+$/.test(tile.id) ? Number(tile.id) : null;
  const tileNameLower = tile.name.trim().toLowerCase();
  for (const product of products) {
    const matchesById =
      numericId !== null && Boolean(product.categoryIds?.includes(numericId));
    const matchesByName =
      Boolean(tileNameLower) &&
      (product.collectionName?.trim().toLowerCase() ?? "") === tileNameLower;
    if (!matchesById && !matchesByName) continue;
    for (const img of product.images) {
      pushUrl(img.url);
    }
  }
  return out;
}

function TechCategoryCover({
  src,
  alt,
  onFail,
}: {
  src: string;
  alt: string;
  onFail: (url: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const checkBroken = () => {
      if (!img.complete) return false;
      if (img.naturalWidth === 0) onFailRef.current(src);
      return true;
    };
    if (checkBroken()) return;
    let ticks = 0;
    let pollId: number | null = null;
    const stopPoll = () => {
      if (pollId !== null) {
        window.clearInterval(pollId);
        pollId = null;
      }
    };
    const handleError = () => {
      stopPoll();
      onFailRef.current(src);
    };
    const handleLoad = () => {
      stopPoll();
    };
    img.addEventListener("error", handleError);
    img.addEventListener("load", handleLoad);
    pollId = window.setInterval(() => {
      ticks += 1;
      if (checkBroken() || ticks >= 20) stopPoll();
    }, 250);
    return () => {
      stopPoll();
      img.removeEventListener("error", handleError);
      img.removeEventListener("load", handleLoad);
    };
  }, [src]);

  return (
    <ResponsiveImage
      ref={imgRef}
      src={src}
      alt={alt}
      sizes="(max-width: 640px) 50vw, 25vw"
      loading="lazy"
      onError={() => onFailRef.current(src)}
      className="size-full object-cover object-center text-transparent transition-transform duration-500 ease-out group-hover:scale-[1.04]"
    />
  );
}

function categoryLayoutClass(count: number): string {
  const base =
    "flex flex-wrap items-stretch justify-center gap-[var(--grid-gap)] [--grid-gap:0.75rem] sm:[--grid-gap:1.25rem]";
  if (count === 1) return `${base} mx-auto max-w-[340px] [--cols:1] sm:max-w-[380px]`;
  if (count === 2) return `${base} mx-auto max-w-2xl [--cols:2]`;
  if (count === 3) return `${base} [--cols:2] sm:[--cols:3]`;
  if (count === 4) return `${base} [--cols:2] lg:[--cols:4]`;
  if (count === 5) return `${base} [--cols:2] sm:[--cols:3] lg:[--cols:5]`;
  if (count === 6) return `${base} [--cols:2] sm:[--cols:3]`;
  return `${base} [--cols:2] lg:[--cols:4]`;
}

export function TechShowcaseCategories({
  section,
  publicCategories,
  collections,
  products = [],
  loading,
  isDemoMode,
  brokenImageUrls,
  onImageBroken,
  onOpenCategory,
  onSelectCategory,
  style,
}: {
  section: StorefrontSection;
  publicCategories: TechPublicCategory[];
  collections: string[];
  products?: TechProduct[];
  loading: boolean;
  isDemoMode: boolean;
  brokenImageUrls?: Record<string, true>;
  onImageBroken?: (url: string) => void;
  onOpenCategory: (slug: string) => void;
  onSelectCategory: (name: string) => void;
  style?: CSSProperties;
}) {
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  if (loading) return null;

  const tiles = buildTiles(section, publicCategories, collections, isDemoMode);
  if (tiles.length === 0) return null;

  const title = str(section.settings.title, "تسوّق حسب الفئة").trim();
  const subtitle = str(section.settings.subtitle).trim();
  const markFailed = (url: string) => {
    const key = url.trim();
    if (!key) return;
    setFailedUrls(prev => (prev[key] ? prev : { ...prev, [key]: true }));
    onImageBroken?.(key);
  };

  return (
    <section
      id="tech-categories"
      style={style}
      className="border-y border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)] py-10 sm:py-14 lg:py-16"
    >
      <div className={TECH_WRAP}>
        {title || subtitle ? (
          <div className="mb-6 sm:mb-8">
            {title ? (
              <h2 className="text-[24px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)] sm:text-[32px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1 text-[13px] font-medium text-[var(--sf-color-text-muted,#475569)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div
          data-categories-count={tiles.length}
          className={categoryLayoutClass(tiles.length)}
        >
          {tiles.map((tile, idx) => {
            const candidates = resolveTileImageCandidates(
              tile,
              products,
              isDemoMode,
              failedUrls,
              brokenImageUrls
            );
            const activeImageUrl = candidates[0] || "";
            const isSinglePlaceholder = !activeImageUrl && tiles.length === 1;
            const isOddLastOnMobile =
              tiles.length > 1 &&
              tiles.length % 2 === 1 &&
              idx === tiles.length - 1;
            const sizeClasses = isOddLastOnMobile
              ? "w-full aspect-[16/9] sm:w-[calc((100%-(var(--cols)-1)*var(--grid-gap)-1px)/var(--cols))] sm:aspect-[3/4]"
              : `w-[calc((100%-(var(--cols)-1)*var(--grid-gap)-1px)/var(--cols))] ${
                  isSinglePlaceholder ? "aspect-[16/10]" : "aspect-[3/4]"
                }`;
            return (
              <button
                key={tile.id}
                id={`tech-${tile.id}`}
                type="button"
                aria-label={tile.name}
                onClick={() => {
                  if (tile.slug) onOpenCategory(tile.slug);
                  else {
                    onSelectCategory(tile.name);
                    scrollToTechTarget("tech-grid");
                  }
                }}
                className={`group relative block shrink-0 overflow-hidden rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] text-right ${sizeClasses}`}
              >
                {activeImageUrl ? (
                  <>
                    <TechCategoryCover
                      src={activeImageUrl}
                      alt={tile.name}
                      onFail={markFailed}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/78 via-[#0B1220]/15 to-transparent"
                    />
                    {tile.isDemo ? (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0B1220]/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        تجريبي
                      </span>
                    ) : null}
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[12px] font-extrabold text-[#0B1220] shadow-xs transition group-hover:bg-[var(--sf-color-accent,#1D4ED8)] group-hover:text-white">
                      <span className="truncate">{tile.name}</span>
                      <ArrowLeft className="size-3.5 shrink-0" strokeWidth={2.2} />
                    </span>
                  </>
                ) : (
                  <>
                    <TechShowcasePlaceholder
                      kind="category"
                      title={tile.name}
                      eyebrow="فئة تقنية"
                      compact={isSinglePlaceholder}
                    />
                    {tile.isDemo ? (
                      <span className="absolute left-2.5 top-2.5 z-20 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-blue-100 backdrop-blur-xs">
                        تجريبي
                      </span>
                    ) : null}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#0B1220] shadow-xs transition group-hover:bg-[var(--sf-color-accent,#1D4ED8)] group-hover:text-white"
                    >
                      <span>تصفّح</span>
                      <ArrowLeft className="size-3.5 shrink-0" strokeWidth={2.2} />
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
