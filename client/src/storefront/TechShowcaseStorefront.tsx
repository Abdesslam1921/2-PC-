import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { StorefrontOffers } from "@/storefront/OfferSection";
import {
  SectionShell,
  type SectionWrapperComponent,
} from "@/storefront/SectionShell";
import { storefrontAnchors } from "@/storefront/sectionIcons";
import { SECTION_LABELS } from "@shared/storefront/sectionFields";
import {
  isStorefrontCartEnabled,
  isStorefrontPreviewDemoEnabled,
  type StorefrontConfig,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import {
  demoToTechProduct,
  findTechDemoProduct,
  stripTechDemoAssetUrl,
  TECH_DEMO_CATEGORIES,
  TECH_DEMO_PRODUCTS,
  TECH_DEMO_PROMO_IMAGE,
} from "./techShowcase/demoData";
import {
  TechShowcaseAnnouncement,
  TechShowcaseHeader,
} from "./techShowcase/TechShowcaseHeader";
import { TechShowcaseHero } from "./techShowcase/TechShowcaseHero";
import { TechShowcaseBento } from "./techShowcase/TechShowcaseBento";
import { TechShowcaseSlider } from "./techShowcase/TechShowcaseSlider";
import { TechShowcaseProductGrid } from "./techShowcase/TechShowcaseProductGrid";
import {
  nonEmptyTechCategories,
  TechShowcaseCategories,
  type TechPublicCategory,
} from "./techShowcase/TechShowcaseCategories";
import { TechShowcaseFooter } from "./techShowcase/TechShowcaseFooter";
import {
  getTechProductCoverUrl,
  resolveTechPrice,
  scrollToTechTarget,
  str,
  TECH_WRAP,
  type TechChipItem,
  type TechNavLink,
  type TechProduct,
} from "./techShowcase/types";

const LazyTechShowcaseProductLanding = lazy(async () => ({
  default: (
    await import("./techShowcase/TechShowcaseProductLanding")
  ).TechShowcaseProductLanding,
}));

export function partitionTechProducts(
  visible: TechProduct[],
  brokenImageUrls: Record<string, true>,
  opts: { isFiltering: boolean; hasFeatured: boolean; hasGrid: boolean }
): { featuredProducts: TechProduct[]; gridProducts: TechProduct[] } {
  const { isFiltering, hasFeatured, hasGrid } = opts;
  if (isFiltering && hasGrid) {
    return { featuredProducts: [], gridProducts: visible };
  }
  const hasUsableImage = (product: TechProduct) => {
    const url = getTechProductCoverUrl(product);
    return Boolean(url && !brokenImageUrls[url]);
  };
  const withImage = visible.filter(hasUsableImage);
  const withoutImage = visible.filter(product => !hasUsableImage(product));
  const ordered = [...withImage, ...withoutImage];

  if (hasFeatured && hasGrid) {
    if (visible.length > 3) {
      const split = Math.min(3, Math.floor(visible.length / 2));
      const featuredProducts = ordered.slice(0, split);
      const featuredIds = new Set(featuredProducts.map(product => product.id));
      const gridProducts = visible.filter(
        product => !featuredIds.has(product.id)
      );
      return { featuredProducts, gridProducts };
    }
    return { featuredProducts: [], gridProducts: visible };
  }
  if (hasFeatured) {
    return { featuredProducts: ordered, gridProducts: [] };
  }
  return { featuredProducts: [], gridProducts: visible };
}

function TechPromoSection({
  section,
  isDemoMode,
}: {
  section: StorefrontSection;
  isDemoMode: boolean;
}) {
  const title = str(section.settings.title).trim();
  const body = str(section.settings.body).trim();
  const ctaLabel = str(section.settings.ctaLabel).trim();
  const rawImage = stripTechDemoAssetUrl(
    str(section.settings.imageUrl),
    isDemoMode
  );
  const imageUrl = rawImage || (isDemoMode ? TECH_DEMO_PROMO_IMAGE : "");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl && !imageFailed);
  if (!title && !body && !showImage) return null;

  if (showImage) {
    return (
      <section
        data-promo-mode="split"
        className="w-full bg-[var(--sf-color-surface-raised,#0B1220)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch md:grid-cols-2">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-transparent md:aspect-auto md:min-h-[440px]">
            <ResponsiveImage
              src={imageUrl}
              alt={title || "مختارات تقنية"}
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="size-full object-cover object-center text-transparent"
            />
          </div>
          <div className="flex flex-col justify-center px-5 py-12 text-right sm:px-10 sm:py-16 lg:px-16">
            <span className="text-[12px] font-bold tracking-wide text-blue-300">
              إصدار مختار
            </span>
            {title ? (
              <h2 className="mt-2.5 text-[28px] font-black leading-[1.18] tracking-tight [text-wrap:balance] sm:text-[38px]">
                {title}
              </h2>
            ) : null}
            {body ? (
              <p className="mt-3.5 max-w-md text-[14.5px] leading-8 text-slate-300">
                {body}
              </p>
            ) : null}
            {ctaLabel ? (
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => scrollToTechTarget("tech-grid")}
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-7 text-[13px] font-extrabold text-[#0B1220] transition hover:bg-blue-50 active:scale-[0.98]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowLeft className="size-4" strokeWidth={2.2} />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-promo-mode="compact"
      className="border-y border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface-muted,#E8EDF5)] py-7 text-[var(--sf-color-text,#0B1220)] sm:py-9"
    >
      <div
        className={`${TECH_WRAP} flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center`}
      >
        <div className="max-w-2xl text-right">
          {title ? (
            <h2 className="text-[20px] font-black leading-snug tracking-tight sm:text-[24px]">
              {title}
            </h2>
          ) : null}
          {body ? (
            <p className="mt-1 text-[13.5px] font-medium leading-7 text-[var(--sf-color-text-muted,#475569)]">
              {body}
            </p>
          ) : null}
        </div>
        {ctaLabel ? (
          <button
            type="button"
            onClick={() => scrollToTechTarget("tech-grid")}
            className="btn-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#0B1220)] px-6 text-[13px] font-bold text-white transition hover:bg-[var(--sf-color-primary-hover,#1E293B)] active:scale-[0.98]"
          >
            <span>{ctaLabel}</span>
            <ArrowLeft className="size-4" strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function TechShowcaseStorefront({
  config,
  storeName,
  allowDemo = false,
  showDemo,
  SectionWrapper = SectionShell,
  highlightSectionId,
  onSelectSection,
}: {
  config: StorefrontConfig;
  storeName: string;
  /** True ONLY in merchant preview (templates gallery / editors); NEVER true on public storefront. */
  allowDemo?: boolean;
  /** Merchant preview demo toggle (defaults to true when allowDemo is true; ignored when allowDemo is false). */
  showDemo?: boolean;
  SectionWrapper?: SectionWrapperComponent;
  highlightSectionId?: string | null;
  onSelectSection?: (id: string, fieldKey?: string | null) => void;
}) {
  const [, setLocation] = useLocation();
  const { addItem, itemCount } = useCart();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [previewDemoSlug, setPreviewDemoSlug] = useState<string | null>(null);
  const [brokenImageUrls, setBrokenImageUrls] = useState<Record<string, true>>(
    {}
  );

  const markImageBroken = useCallback((url: string) => {
    const key = url.trim();
    if (!key) return;
    setBrokenImageUrls(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const productsQuery = trpc.products.publicList.useQuery();
  const categoriesQuery = trpc.categories.publicList.useQuery(undefined, {
    retry: false,
  });
  const offersQuery = trpc.offers.publicList.useQuery(undefined, {
    retry: false,
  });

  const realProducts = (productsQuery.data ?? []) as unknown as TechProduct[];
  const publicCategories = (categoriesQuery.data ??
    []) as unknown as TechPublicCategory[];
  const offers = offersQuery.data ?? [];
  const isEmptyPublicStore =
    !productsQuery.isLoading && realProducts.length === 0 && !allowDemo;
  const isPreviewDemoActive = Boolean(
    allowDemo && (showDemo ?? isStorefrontPreviewDemoEnabled(config))
  );
  const isDemoMode = !productsQuery.isLoading && isPreviewDemoActive;
  const showCart = isStorefrontCartEnabled(config);
  const anchors = useMemo(() => storefrontAnchors(config), [config]);

  const catalog = useMemo<TechProduct[]>(() => {
    if (!isPreviewDemoActive) return realProducts;
    return [...realProducts, ...TECH_DEMO_PRODUCTS.map(demoToTechProduct)];
  }, [isPreviewDemoActive, realProducts]);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const product of realProducts) {
      if (product.collectionName) set.add(product.collectionName);
    }
    return Array.from(set).slice(0, 6);
  }, [realProducts]);

  const visibleRealCategories = useMemo(
    () => nonEmptyTechCategories(publicCategories),
    [publicCategories]
  );

  const categoryChips = useMemo<TechChipItem[]>(() => {
    const out: TechChipItem[] = [];
    const seen = new Set<string>();
    const pushChip = (chip: TechChipItem) => {
      const key = chip.name.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push(chip);
    };

    for (const cat of visibleRealCategories) {
      pushChip({ id: String(cat.id), name: cat.name, slug: cat.slug });
    }
    for (const name of collections) {
      pushChip({ id: name, name });
    }
    if (isDemoMode) {
      for (const cat of TECH_DEMO_CATEGORIES) {
        pushChip({ id: cat.id, name: cat.name });
      }
      for (const product of catalog) {
        if (product.collectionName) {
          pushChip({
            id: `col-${product.collectionName}`,
            name: product.collectionName,
          });
        }
      }
    }
    return out;
  }, [visibleRealCategories, collections, isDemoMode, catalog]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cat = activeCategory.trim().toLowerCase();
    return catalog.filter(product => {
      if (cat) {
        const hay =
          `${product.collectionName ?? ""} ${product.title} ${product.description}`.toLowerCase();
        if (!hay.includes(cat)) return false;
      }
      if (q) {
        const hay =
          `${product.title} ${product.description} ${product.collectionName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, search, activeCategory]);

  const sections = useMemo(
    () =>
      [...config.sections]
        .filter(section => section.enabled)
        .sort((a, b) => a.order - b.order),
    [config.sections]
  );

  const isFiltering = Boolean(search.trim() || activeCategory.trim());
  const hasFeatured = sections.some(s => s.type === "featured_products");
  const hasGrid = sections.some(s => s.type === "product_grid");

  const { featuredProducts, gridProducts } = useMemo(
    () =>
      partitionTechProducts(visible, brokenImageUrls, {
        isFiltering,
        hasFeatured,
        hasGrid,
      }),
    [visible, brokenImageUrls, isFiltering, hasFeatured, hasGrid]
  );

  const navLinks = useMemo<TechNavLink[]>(() => {
    const links: TechNavLink[] = [];
    for (const section of sections) {
      if (section.type === "featured_products" && featuredProducts.length > 0) {
        links.push({
          label: str(section.settings.title, "أبرز الإصدارات"),
          target: "tech-featured",
        });
      } else if (section.type === "product_grid") {
        links.push({
          label: str(section.settings.title, "كل الأجهزة"),
          target: "tech-grid",
        });
      } else if (section.type === "categories" && categoryChips.length > 0) {
        links.push({
          label: str(section.settings.title, "الفئات"),
          target: "tech-categories",
        });
      } else if (
        section.type === "benefits" &&
        (section.items?.length ?? 0) > 0
      ) {
        links.push({
          label: "المزايا",
          target: "tech-bento",
        });
      }
    }
    return links;
  }, [sections, featuredProducts.length, categoryChips.length]);

  const openProduct = (product: TechProduct) => {
    if (product.isDemo) {
      if (allowDemo && product.slug) setPreviewDemoSlug(product.slug);
      return;
    }
    setLocation(`/p/${product.id}`);
  };

  const add = (product: TechProduct): boolean => {
    if (product.isDemo || product.id < 0) {
      toast.info("منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو طلبه");
      return false;
    }
    const { variant, price, compareAtPrice } = resolveTechPrice(product);
    if (!price) return false;
    addItem({
      productId: product.id,
      productKind: product.productKind,
      variantId: variant?.id,
      title: product.title,
      imageUrl: product.images[0]?.url,
      price,
      compareAtPrice: compareAtPrice ?? undefined,
      maxQuantity:
        product.trackInventory && !product.continueSelling
          ? (variant?.stock ?? product.inventory)
          : undefined,
    });
    toast.success(`أُضيف «${product.title}» إلى السلة.`);
    return true;
  };

  if (productsQuery.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F4F6FA)]">
        <span
          aria-label="جاري التحميل"
          className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#DCE3EE)] border-t-[var(--sf-color-accent,#1D4ED8)]"
        />
      </div>
    );
  }

  if (isEmptyPublicStore) {
    const footerSection = config.sections.find(s => s.type === "footer") ?? {
      id: "footer",
      type: "footer" as const,
      enabled: true,
      order: 99,
      settings: {},
    };
    const displayName = storeName.trim() || "المتجر";
    return (
      <div
        dir="rtl"
        data-sf-template="tech-showcase"
        className="flex min-h-screen flex-col overflow-x-clip bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)]"
      >
        <header className="border-b border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${TECH_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 lg:min-h-[68px]`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--sf-color-primary,#0B1220)] text-[14px] font-black text-white">
                {displayName.slice(0, 1)}
              </span>
              <span className="truncate text-[16px] font-black tracking-tight">
                {displayName}
              </span>
            </div>
          </div>
        </header>

        <main
          className={`${TECH_WRAP} flex flex-1 items-center justify-center py-20 sm:py-28`}
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white px-8 py-14 text-center shadow-xs">
            <h1 className="text-[24px] font-black tracking-tight sm:text-[28px]">
              {displayName}
            </h1>
            <p className="mt-3 text-[14.5px] font-medium text-[var(--sf-color-text-muted,#475569)]">
              لا توجد منتجات متاحة حالياً
            </p>
          </div>
        </main>

        <TechShowcaseFooter
          section={footerSection}
          storeName={displayName}
          anchors={anchors}
          navLinks={[]}
        />
      </div>
    );
  }

  if (isDemoMode && previewDemoSlug) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F4F6FA)]">
            <span
              aria-label="جاري التحميل"
              className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#DCE3EE)] border-t-[var(--sf-color-accent,#1D4ED8)]"
            />
          </div>
        }
      >
        <LazyTechShowcaseProductLanding
          mode="demo"
          demoProduct={findTechDemoProduct(previewDemoSlug)}
          templateInfo={{
            templateKey: "tech-showcase",
            storeName: storeName.trim() || "المتجر",
            config,
          }}
          onBack={() => setPreviewDemoSlug(null)}
        />
      </Suspense>
    );
  }

  const activeFilterLabel =
    activeCategory || (search.trim() ? `بحث: ${search.trim()}` : "");
  const clearFilters = () => {
    setSearch("");
    setActiveCategory("");
  };

  const renderSection = (section: StorefrontSection) => {
    switch (section.type) {
      case "announcement":
        return <TechShowcaseAnnouncement section={section} />;
      case "header":
        return (
          <TechShowcaseHeader
            section={section}
            storeName={storeName}
            search={search}
            onSearchChange={setSearch}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            categoryChips={categoryChips}
            navLinks={navLinks}
            itemCount={itemCount}
            isPreview={allowDemo}
            onOpenCart={() => setLocation("/store/cart")}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
          />
        );
      case "hero":
        return (
          <TechShowcaseHero
            section={section}
            isDemoMode={isDemoMode}
            onNavigate={href => setLocation(href)}
          />
        );
      case "benefits":
        return (
          <TechShowcaseBento
            section={section}
            onNavigate={href => setLocation(href)}
          />
        );
      case "categories":
        return (
          <TechShowcaseCategories
            section={section}
            publicCategories={publicCategories}
            collections={collections}
            products={catalog}
            loading={categoriesQuery.isLoading}
            isDemoMode={isDemoMode}
            brokenImageUrls={brokenImageUrls}
            onImageBroken={markImageBroken}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
            onSelectCategory={setActiveCategory}
          />
        );
      case "featured_products":
        return (
          <TechShowcaseSlider
            section={section}
            products={featuredProducts}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
            brokenImageUrls={brokenImageUrls}
            onImageBroken={markImageBroken}
          />
        );
      case "promo":
        return <TechPromoSection section={section} isDemoMode={isDemoMode} />;
      case "product_grid":
        return (
          <TechShowcaseProductGrid
            id="tech-grid"
            section={section}
            defaultTitle="كل الأجهزة والإكسسوارات"
            products={gridProducts}
            activeFilterLabel={activeFilterLabel}
            onClearFilter={isFiltering ? clearFilters : undefined}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
            brokenImageUrls={brokenImageUrls}
            onImageBroken={markImageBroken}
          />
        );
      case "offers":
        return (
          <StorefrontOffers
            section={section}
            offers={offers}
            template="tech-showcase"
          />
        );
      case "newsletter":
      case "testimonials":
        return null;
      case "footer":
        return (
          <TechShowcaseFooter
            section={section}
            storeName={storeName}
            anchors={anchors}
            navLinks={navLinks}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      id="tech-top"
      dir="rtl"
      data-sf-template="tech-showcase"
      className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)]"
    >
      {sections.map(section => {
        const content = renderSection(section);
        if (!content) return null;
        return (
          <Fragment key={section.id}>
            <SectionWrapper
              id={section.id}
              label={SECTION_LABELS[section.type]}
              settings={section.settings}
              highlight={highlightSectionId === section.id}
              onSelect={onSelectSection}
            >
              {content}
            </SectionWrapper>
            {section.type === "header" && isDemoMode ? (
              <div className="border-b border-[#BFDBFE] bg-[var(--sf-color-accent-soft,#EFF6FF)] py-2">
                <div
                  className={`${TECH_WRAP} flex items-center justify-center gap-2 text-center text-[12px] font-semibold text-[var(--sf-color-text,#0B1220)]`}
                >
                  <span className="rounded-full bg-[var(--sf-color-accent,#1D4ED8)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                    تجريبي
                  </span>
                  <span>
                    معاينة بمحتوى تجريبي مدمج مع منتجاتك — لا يظهر للعملاء في المتجر العام
                  </span>
                </div>
              </div>
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
