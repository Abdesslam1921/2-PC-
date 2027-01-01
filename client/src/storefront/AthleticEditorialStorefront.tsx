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
import { ArrowLeft, Check } from "lucide-react";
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
  ATHLETIC_DEMO_CATEGORIES,
  ATHLETIC_DEMO_PRODUCTS,
  ATHLETIC_DEMO_PROMO_IMAGE,
  demoToAthleticProduct,
  findAthleticDemoProduct,
  stripDemoAssetUrl,
} from "./athleticEditorial/demoData";
import {
  AthleticEditorialAnnouncement,
  AthleticEditorialHeader,
} from "./athleticEditorial/AthleticEditorialHeader";
import { AthleticEditorialHero } from "./athleticEditorial/AthleticEditorialHero";
import { AthleticEditorialSlider } from "./athleticEditorial/AthleticEditorialSlider";
import { AthleticEditorialProductGrid } from "./athleticEditorial/AthleticEditorialProductGrid";
import {
  AthleticEditorialCategories,
  nonEmptyAthleticCategories,
  type AthleticPublicCategory,
} from "./athleticEditorial/AthleticEditorialCategories";
import {
  AthleticEditorialFooter,
  AthleticEditorialSignature,
} from "./athleticEditorial/AthleticEditorialFooter";
import {
  ATHLETIC_WRAP,
  getProductCoverUrl,
  resolveAthleticPrice,
  scrollToAthleticTarget,
  str,
  type AthleticChipItem,
  type AthleticNavLink,
  type AthleticProduct,
} from "./athleticEditorial/types";

export function partitionAthleticProducts(
  visible: AthleticProduct[],
  brokenImageUrls: Record<string, true>,
  opts: { isFiltering: boolean; hasFeatured: boolean; hasGrid: boolean }
): { featuredProducts: AthleticProduct[]; gridProducts: AthleticProduct[] } {
  const { isFiltering, hasFeatured, hasGrid } = opts;
  if (isFiltering && hasGrid) {
    return { featuredProducts: [], gridProducts: visible };
  }
  const hasUsableImage = (product: AthleticProduct) => {
    const url = getProductCoverUrl(product);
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

const LazyAthleticEditorialProductLanding = lazy(async () => ({
  default: (
    await import("./athleticEditorial/AthleticEditorialProductLanding")
  ).AthleticEditorialProductLanding,
}));

function AthleticPromoSection({
  section,
  isDemoMode,
}: {
  section: StorefrontSection;
  isDemoMode: boolean;
}) {
  const title = str(section.settings.title).trim();
  const body = str(section.settings.body).trim();
  const ctaLabel = str(section.settings.ctaLabel).trim();
  const rawImage = stripDemoAssetUrl(
    str(section.settings.imageUrl),
    isDemoMode
  );
  const imageUrl = rawImage || (isDemoMode ? ATHLETIC_DEMO_PROMO_IMAGE : "");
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
        className="w-full bg-[var(--sf-color-surface-raised,#111111)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch md:grid-cols-2">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-transparent md:aspect-auto md:min-h-[460px]">
            <ResponsiveImage
              src={imageUrl}
              alt={title || "مختارات المتجر"}
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="size-full object-cover object-center"
            />
          </div>
          <div className="flex flex-col justify-center px-5 py-12 text-right sm:px-10 sm:py-16 lg:px-16">
            <span className="text-[12px] font-extrabold tracking-wide text-[#FF8B73]">
              قصة المجموعة
            </span>
            {title ? (
              <h2 className="mt-2.5 text-[28px] font-black leading-[1.18] tracking-tight [text-wrap:balance] sm:text-[40px]">
                {title}
              </h2>
            ) : null}
            {body ? (
              <p className="mt-3.5 max-w-md text-[14.5px] leading-8 text-white/85">
                {body}
              </p>
            ) : null}
            {ctaLabel ? (
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => scrollToAthleticTarget("athletic-grid")}
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-7 text-[13.5px] font-extrabold text-[#111111] transition hover:bg-white/90 active:scale-[0.98]"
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
      className="border-y border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] py-7 text-[var(--sf-color-text,#111111)] sm:py-9"
    >
      <div
        className={`${ATHLETIC_WRAP} flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center`}
      >
        <div className="max-w-2xl text-right">
          {title ? (
            <h2 className="text-[20px] font-black leading-snug tracking-tight sm:text-[24px]">
              {title}
            </h2>
          ) : null}
          {body ? (
            <p className="mt-1 text-[13.5px] font-medium leading-7 text-[var(--sf-color-text-muted,#59595E)]">
              {body}
            </p>
          ) : null}
        </div>
        {ctaLabel ? (
          <button
            type="button"
            onClick={() => scrollToAthleticTarget("athletic-grid")}
            className="btn-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] px-6 text-[13px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)] active:scale-[0.98]"
          >
            <span>{ctaLabel}</span>
            <ArrowLeft className="size-4" strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function AthleticBenefitsSection({ section }: { section: StorefrontSection }) {
  const items = section.items ?? [];
  if (items.length === 0) return null;
  const title = str(section.settings.title).trim();

  return (
    <section
      id="athletic-benefits"
      className="border-t border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] py-12 sm:py-16"
    >
      <div className={ATHLETIC_WRAP}>
        {title ? (
          <h2 className="mb-8 text-center text-[22px] font-black text-[var(--sf-color-text,#111111)] sm:text-[28px]">
            {title}
          </h2>
        ) : null}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(item => {
            const Icon = sectionIcon(item.icon, Check);
            return (
              <div
                key={item.id}
                className="border-t-2 border-[var(--sf-color-primary,#111111)] pt-4"
              >
                <Icon
                  className="size-5 text-[var(--sf-color-accent,#C83214)]"
                  strokeWidth={2}
                />
                <h3 className="mt-3 text-[14.5px] font-extrabold text-[var(--sf-color-text,#111111)]">
                  {item.name}
                </h3>
                {item.text ? (
                  <p className="mt-1.5 text-[13px] leading-6 text-[var(--sf-color-text-muted,#59595E)]">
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

export function AthleticEditorialStorefront({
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

  const realProducts = (productsQuery.data ?? []) as unknown as AthleticProduct[];
  const publicCategories = (categoriesQuery.data ??
    []) as unknown as AthleticPublicCategory[];
  const offers = offersQuery.data ?? [];
  const isEmptyPublicStore =
    !productsQuery.isLoading && realProducts.length === 0 && !allowDemo;
  const isPreviewDemoActive = Boolean(
    allowDemo && (showDemo ?? isStorefrontPreviewDemoEnabled(config))
  );
  const isDemoMode = !productsQuery.isLoading && isPreviewDemoActive;
  const showCart = isStorefrontCartEnabled(config);
  const anchors = useMemo(() => storefrontAnchors(config), [config]);

  const catalog = useMemo<AthleticProduct[]>(() => {
    if (!isPreviewDemoActive) return realProducts;
    const demoItems = ATHLETIC_DEMO_PRODUCTS.map(demoToAthleticProduct);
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
    () => nonEmptyAthleticCategories(publicCategories),
    [publicCategories]
  );

  const categoryChips = useMemo<AthleticChipItem[]>(() => {
    const out: AthleticChipItem[] = [];
    const seen = new Set<string>();
    const pushChip = (chip: AthleticChipItem) => {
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
      for (const cat of ATHLETIC_DEMO_CATEGORIES) {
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
      partitionAthleticProducts(visible, brokenImageUrls, {
        isFiltering,
        hasFeatured,
        hasGrid,
      }),
    [visible, brokenImageUrls, isFiltering, hasFeatured, hasGrid]
  );

  const navLinks = useMemo<AthleticNavLink[]>(() => {
    const links: AthleticNavLink[] = [];
    for (const section of sections) {
      if (section.type === "featured_products" && featuredProducts.length > 0) {
        links.push({
          label: str(section.settings.title, "وصل حديثاً"),
          target: "athletic-featured",
        });
      } else if (section.type === "product_grid") {
        links.push({
          label: str(section.settings.title, "المجموعة الكاملة"),
          target: "athletic-grid",
        });
      } else if (section.type === "categories" && categoryChips.length > 0) {
        links.push({
          label: str(section.settings.title, "الفئات"),
          target: "athletic-categories",
        });
      } else if (
        section.type === "benefits" &&
        (section.items?.length ?? 0) > 0
      ) {
        links.push({
          label: str(section.settings.title, "مزايا المتجر"),
          target: "athletic-benefits",
        });
      }
    }
    return links;
  }, [sections, featuredProducts.length, categoryChips.length]);

  const openProduct = (product: AthleticProduct) => {
    if (product.isDemo) {
      if (allowDemo && product.slug) setPreviewDemoSlug(product.slug);
      return;
    }
    setLocation(`/p/${product.id}`);
  };

  const add = (product: AthleticProduct): boolean => {
    if (product.isDemo || product.id < 0) {
      toast.info("منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو طلبه");
      return false;
    }
    const { variant, price, compareAtPrice } = resolveAthleticPrice(product);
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
      <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FFFFFF)]">
        <span
          aria-label="جاري التحميل"
          className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E5E5E5)] border-t-[var(--sf-color-primary,#111111)]"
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
        data-sf-template="athletic-editorial"
        className="flex min-h-screen flex-col overflow-x-clip bg-[var(--sf-color-background,#FFFFFF)] text-[var(--sf-color-text,#111111)]"
      >
        <header className="border-b border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${ATHLETIC_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 lg:min-h-[68px]`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-[var(--sf-color-primary,#111111)] text-[14px] font-black text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                {displayName.slice(0, 1)}
              </span>
              <span className="truncate text-[16px] font-black tracking-tight">
                {displayName}
              </span>
            </div>
          </div>
        </header>

        <main
          className={`${ATHLETIC_WRAP} flex flex-1 items-center justify-center py-20 sm:py-28`}
        >
          <div className="w-full max-w-md border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] px-8 py-14 text-center">
            <h1 className="text-[24px] font-black tracking-tight sm:text-[28px]">
              {displayName}
            </h1>
            <p className="mt-3 text-[14.5px] font-medium text-[var(--sf-color-text-muted,#59595E)]">
              لا توجد منتجات متاحة حالياً
            </p>
          </div>
        </main>

        <AthleticEditorialFooter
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
          <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FFFFFF)]">
            <span
              aria-label="جاري التحميل"
              className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E5E5E5)] border-t-[var(--sf-color-primary,#111111)]"
            />
          </div>
        }
      >
        <LazyAthleticEditorialProductLanding
          mode="demo"
          demoProduct={findAthleticDemoProduct(previewDemoSlug)}
          templateInfo={{
            templateKey: "athletic-editorial",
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
        return <AthleticEditorialAnnouncement section={section} />;
      case "header":
        return (
          <AthleticEditorialHeader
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
          <AthleticEditorialHero
            section={section}
            fallbackProduct={catalog[0]}
            isDemoMode={isDemoMode}
            onNavigate={href => setLocation(href)}
          />
        );
      case "featured_products":
        return (
          <AthleticEditorialSlider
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
        return (
          <AthleticPromoSection section={section} isDemoMode={isDemoMode} />
        );
      case "product_grid":
        return (
          <AthleticEditorialProductGrid
            id="athletic-grid"
            section={section}
            defaultTitle="المجموعة الكاملة"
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
      case "categories":
        return (
          <AthleticEditorialCategories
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
      case "offers":
        return (
          <StorefrontOffers
            section={section}
            offers={offers}
            template="athletic-editorial"
          />
        );
      case "benefits":
        return <AthleticBenefitsSection section={section} />;
      case "newsletter":
      case "testimonials":
        return null;
      case "footer":
        return (
          <AthleticEditorialFooter
            section={section}
            storeName={storeName}
            anchors={anchors}
            navLinks={navLinks}
          />
        );
      case "signature":
        return (
          <AthleticEditorialSignature section={section} storeName={storeName} />
        );
      default:
        return null;
    }
  };

  return (
    <div
      id="athletic-top"
      dir="rtl"
      data-sf-template="athletic-editorial"
      className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#FFFFFF)] text-[var(--sf-color-text,#111111)]"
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
              <div className="border-b border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-accent-soft,#FDF0ED)] py-2">
                <div
                  className={`${ATHLETIC_WRAP} flex items-center justify-center gap-2 text-center text-[12px] font-semibold text-[var(--sf-color-text,#111111)]`}
                >
                  <span className="rounded-full bg-[var(--sf-color-primary,#111111)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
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
