import { Fragment, lazy, Suspense, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
} from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { StorefrontOffers } from "@/storefront/OfferSection";
import {
  SectionShell,
  type SectionWrapperComponent,
} from "@/storefront/SectionShell";
import { sectionIcon, storefrontAnchors } from "@/storefront/sectionIcons";
import { SECTION_LABELS } from "@shared/storefront/sectionFields";
import {
  isStorefrontCartEnabled,
  isStorefrontPreviewDemoEnabled,
  type StorefrontConfig,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import {
  LUXURY_DEMO_CATEGORIES,
  LUXURY_DEMO_PRODUCTS,
  LUXURY_DEMO_PROMO_IMAGE,
  demoToLuxuryProduct,
  findLuxuryDemoProduct,
  stripDemoAssetUrl,
} from "./luxuryMinimal/demoData";
import {
  LuxuryMinimalAnnouncement,
  LuxuryMinimalHeader,
} from "./luxuryMinimal/LuxuryMinimalHeader";
import { LuxuryMinimalHero } from "./luxuryMinimal/LuxuryMinimalHero";
import { LuxuryMinimalProductGrid } from "./luxuryMinimal/LuxuryMinimalProductGrid";
import {
  LuxuryMinimalCategories,
  nonEmptyLuxuryCategories,
  type LuxuryPublicCategory,
} from "./luxuryMinimal/LuxuryMinimalCategories";
import {
  LuxuryMinimalFooter,
  LuxuryMinimalSignature,
} from "./luxuryMinimal/LuxuryMinimalFooter";
import {
  LUXURY_WRAP,
  resolveLuxuryPrice,
  scrollToLuxuryTarget,
  str,
  type LuxuryChipItem,
  type LuxuryNavLink,
  type LuxuryProduct,
} from "./luxuryMinimal/types";

const LazyLuxuryMinimalProductLanding = lazy(async () => ({
  default: (await import("./luxuryMinimal/LuxuryMinimalProductLanding"))
    .LuxuryMinimalProductLanding,
}));

function LuxuryPromoSection({
  section,
  fallbackProduct,
  isDemoMode,
}: {
  section: StorefrontSection;
  fallbackProduct?: LuxuryProduct;
  isDemoMode: boolean;
}) {
  const title = str(section.settings.title).trim();
  const body = str(section.settings.body).trim();
  const ctaLabel = str(section.settings.ctaLabel).trim();
  const rawImage = stripDemoAssetUrl(
    str(section.settings.imageUrl),
    isDemoMode
  );
  const imageUrl =
    rawImage ||
    stripDemoAssetUrl(fallbackProduct?.images[0]?.url, isDemoMode) ||
    (isDemoMode ? LUXURY_DEMO_PROMO_IMAGE : "");

  if (!title && !body && !imageUrl) return null;

  if (imageUrl) {
    return (
      <section className="border-y border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch md:grid-cols-2">
          <div className="flex flex-col justify-center px-5 py-12 text-right sm:px-10 sm:py-16 lg:px-16">
            {title ? (
              <h2 className="text-[24px] font-semibold tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[32px]">
                {title}
              </h2>
            ) : null}
            {body ? (
              <p className="mt-3 max-w-md text-[14.5px] leading-8 text-[var(--sf-color-text-muted,#5C5852)]">
                {body}
              </p>
            ) : null}
            {ctaLabel ? (
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => scrollToLuxuryTarget("luxury-grid")}
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-primary,#111111)] px-7 text-[13px] font-medium text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowLeft className="size-4" strokeWidth={1.6} />
                </button>
              </div>
            ) : null}
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-transparent md:aspect-auto md:min-h-[420px]">
            <ResponsiveImage
              src={imageUrl}
              alt={title || "اختيارات المتجر"}
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="lazy"
              className="size-full object-cover"
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-y border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-accent-soft,#F3ECE2)]/60 py-12 sm:py-16">
      <div className={`${LUXURY_WRAP} max-w-3xl text-center`}>
        {title ? (
          <h2 className="text-[22px] font-semibold tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[28px]">
            {title}
          </h2>
        ) : null}
        {body ? (
          <p className="mt-3 text-[14px] leading-8 text-[var(--sf-color-text-muted,#5C5852)]">
            {body}
          </p>
        ) : null}
        {ctaLabel ? (
          <button
            type="button"
            onClick={() => scrollToLuxuryTarget("luxury-grid")}
            className="btn-press mt-6 inline-flex min-h-11 items-center gap-2 rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-primary,#111111)] px-6 text-[13px] font-medium text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
          >
            <span>{ctaLabel}</span>
            <ArrowLeft className="size-4" strokeWidth={1.6} />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function LuxuryBenefitsSection({ section }: { section: StorefrontSection }) {
  const items = section.items ?? [];
  if (items.length === 0) return null;
  const title = str(section.settings.title).trim();

  return (
    <section
      id="luxury-benefits"
      className="border-t border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] py-12 sm:py-16"
    >
      <div className={LUXURY_WRAP}>
        {title ? (
          <h2 className="mb-8 text-center text-[20px] font-semibold text-[var(--sf-color-text,#111111)] sm:text-[24px]">
            {title}
          </h2>
        ) : null}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(item => {
            const Icon = sectionIcon(item.icon, Check);
            return (
              <div
                key={item.id}
                className="border-t border-[var(--sf-color-border,#E5E1D8)] pt-4"
              >
                <Icon
                  className="size-5 text-[var(--sf-color-accent,#7A5C38)]"
                  strokeWidth={1.5}
                />
                <h3 className="mt-3 text-[14px] font-semibold text-[var(--sf-color-text,#111111)]">
                  {item.name}
                </h3>
                {item.text ? (
                  <p className="mt-1.5 text-[13px] leading-6 text-[var(--sf-color-text-muted,#5C5852)]">
                    {item.text}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LuxuryMinimalStorefront({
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

  const productsQuery = trpc.products.publicList.useQuery();
  const categoriesQuery = trpc.categories.publicList.useQuery(undefined, {
    retry: false,
  });
  const offersQuery = trpc.offers.publicList.useQuery(undefined, {
    retry: false,
  });

  const realProducts = (productsQuery.data ?? []) as unknown as LuxuryProduct[];
  const publicCategories = (categoriesQuery.data ??
    []) as unknown as LuxuryPublicCategory[];
  const offers = offersQuery.data ?? [];
  const isEmptyPublicStore =
    !productsQuery.isLoading && realProducts.length === 0 && !allowDemo;
  const isPreviewDemoActive = Boolean(
    allowDemo && (showDemo ?? isStorefrontPreviewDemoEnabled(config))
  );
  const isDemoMode = !productsQuery.isLoading && isPreviewDemoActive;
  const showCart = isStorefrontCartEnabled(config);
  const anchors = useMemo(() => storefrontAnchors(config), [config]);

  const catalog = useMemo<LuxuryProduct[]>(() => {
    if (!isPreviewDemoActive) return realProducts;
    const demoItems = LUXURY_DEMO_PRODUCTS.map(demoToLuxuryProduct);
    return [...realProducts, ...demoItems];
  }, [isPreviewDemoActive, realProducts]);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const product of realProducts) {
      if (product.collectionName) set.add(product.collectionName);
    }
    return Array.from(set).slice(0, 6);
  }, [realProducts]);

  const visibleRealCategories = useMemo(
    () => nonEmptyLuxuryCategories(publicCategories),
    [publicCategories]
  );

  const categoryChips = useMemo<LuxuryChipItem[]>(() => {
    if (visibleRealCategories.length > 0) {
      return visibleRealCategories.map(cat => ({
        id: String(cat.id),
        name: cat.name,
        slug: cat.slug,
      }));
    }
    if (collections.length > 0) {
      return collections.map(name => ({ id: name, name }));
    }
    if (isDemoMode) {
      return LUXURY_DEMO_CATEGORIES.map(cat => ({ id: cat.id, name: cat.name }));
    }
    return [];
  }, [visibleRealCategories, collections, isDemoMode]);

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

  const { featuredProducts, gridProducts } = useMemo(() => {
    if (isFiltering && hasGrid) {
      return { featuredProducts: [], gridProducts: visible };
    }
    if (hasFeatured && hasGrid) {
      if (visible.length > 3) {
        const split = Math.min(3, Math.floor(visible.length / 2));
        return {
          featuredProducts: visible.slice(0, split),
          gridProducts: visible.slice(split),
        };
      }
      return { featuredProducts: [], gridProducts: visible };
    }
    return { featuredProducts: visible, gridProducts: visible };
  }, [visible, isFiltering, hasFeatured, hasGrid]);

  const navLinks = useMemo<LuxuryNavLink[]>(() => {
    const links: LuxuryNavLink[] = [];
    for (const section of sections) {
      if (section.type === "featured_products" && featuredProducts.length > 0) {
        links.push({
          label: str(section.settings.title, "مختارات المتجر"),
          target: "luxury-featured",
        });
      } else if (section.type === "product_grid") {
        links.push({
          label: str(section.settings.title, "المجموعة الكاملة"),
          target: "luxury-grid",
        });
      } else if (
        section.type === "categories" &&
        categoryChips.length > 0
      ) {
        links.push({
          label: str(section.settings.title, "الفئات"),
          target: "luxury-categories",
        });
      } else if (
        section.type === "benefits" &&
        (section.items?.length ?? 0) > 0
      ) {
        links.push({
          label: str(section.settings.title, "مزايا المتجر"),
          target: "luxury-benefits",
        });
      }
    }
    return links;
  }, [sections, featuredProducts.length, categoryChips.length]);

  const openProduct = (product: LuxuryProduct) => {
    if (product.isDemo) {
      if (allowDemo && product.slug) setPreviewDemoSlug(product.slug);
      return;
    }
    setLocation(`/p/${product.id}`);
  };

  const add = (product: LuxuryProduct): boolean => {
    if (product.isDemo || product.id < 0) {
      toast.info("منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو طلبه");
      return false;
    }
    const { variant, price, compareAtPrice } = resolveLuxuryPrice(product);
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
      <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FAF9F6)]">
        <span
          aria-label="جاري التحميل"
          className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E5E1D8)] border-t-[var(--sf-color-primary,#111111)]"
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
        data-sf-template="luxury-minimal"
        className="flex min-h-screen flex-col overflow-x-clip bg-[var(--sf-color-background,#FAF9F6)] text-[var(--sf-color-text,#111111)]"
      >
        <header className="border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${LUXURY_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 sm:min-h-[72px]`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface-muted,#F2F0EB)] text-[13px] font-semibold">
                {displayName.slice(0, 1)}
              </span>
              <span className="truncate text-[16px] font-semibold tracking-tight">
                {displayName}
              </span>
            </div>
          </div>
        </header>

        <main
          className={`${LUXURY_WRAP} flex flex-1 items-center justify-center py-20 sm:py-28`}
        >
          <div className="w-full max-w-md rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] px-8 py-14 text-center">
            <h1 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">
              {displayName}
            </h1>
            <p className="mt-3 text-[14.5px] text-[var(--sf-color-text-muted,#5C5852)]">
              لا توجد منتجات متاحة حالياً
            </p>
          </div>
        </main>

        <LuxuryMinimalFooter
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
          <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FAF9F6)]">
            <span
              aria-label="جاري التحميل"
              className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E5E1D8)] border-t-[var(--sf-color-primary,#111111)]"
            />
          </div>
        }
      >
        <LazyLuxuryMinimalProductLanding
          mode="demo"
          demoProduct={findLuxuryDemoProduct(previewDemoSlug)}
          templateInfo={{
            templateKey: "luxury-minimal",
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
        return <LuxuryMinimalAnnouncement section={section} />;
      case "header":
        return (
          <LuxuryMinimalHeader
            section={section}
            storeName={storeName}
            search={search}
            onSearchChange={setSearch}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            categoryChips={categoryChips}
            navLinks={navLinks}
            itemCount={itemCount}
            onOpenCart={() => setLocation("/store/cart")}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
          />
        );
      case "hero":
        return (
          <LuxuryMinimalHero
            section={section}
            fallbackProduct={catalog[0]}
            isDemoMode={isDemoMode}
            onNavigate={href => setLocation(href)}
          />
        );
      case "featured_products":
        return (
          <LuxuryMinimalProductGrid
            id="luxury-featured"
            section={section}
            defaultTitle="مختارات المتجر"
            products={featuredProducts}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
          />
        );
      case "product_grid":
        return (
          <LuxuryMinimalProductGrid
            id="luxury-grid"
            section={section}
            defaultTitle="المجموعة الكاملة"
            products={gridProducts}
            activeFilterLabel={activeFilterLabel}
            onClearFilter={isFiltering ? clearFilters : undefined}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
          />
        );
      case "promo":
        return (
          <LuxuryPromoSection
            section={section}
            fallbackProduct={catalog[1] ?? catalog[0]}
            isDemoMode={isDemoMode}
          />
        );
      case "categories":
        return (
          <LuxuryMinimalCategories
            section={section}
            publicCategories={publicCategories}
            collections={collections}
            loading={categoriesQuery.isLoading}
            isDemoMode={isDemoMode}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
            onSelectCategory={setActiveCategory}
          />
        );
      case "offers":
        return (
          <StorefrontOffers
            section={section}
            offers={offers}
            template="luxury-minimal"
          />
        );
      case "benefits":
        return <LuxuryBenefitsSection section={section} />;
      case "newsletter":
      case "testimonials":
        return null;
      case "footer":
        return (
          <LuxuryMinimalFooter
            section={section}
            storeName={storeName}
            anchors={anchors}
            navLinks={navLinks}
          />
        );
      case "signature":
        return (
          <LuxuryMinimalSignature section={section} storeName={storeName} />
        );
      default:
        return null;
    }
  };

  return (
    <div
      id="luxury-top"
      dir="rtl"
      data-sf-template="luxury-minimal"
      className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#FAF9F6)] text-[var(--sf-color-text,#111111)]"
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
              <div className="border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-accent-soft,#F3ECE2)] py-2">
                <div
                  className={`${LUXURY_WRAP} flex items-center justify-center gap-2 text-center text-[12px] font-medium text-[var(--sf-color-text,#111111)]`}
                >
                  <span className="rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-primary,#111111)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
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
