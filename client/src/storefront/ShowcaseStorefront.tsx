import { Fragment, lazy, Suspense, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { StorefrontOffers } from "@/storefront/OfferSection";
import { SectionShell, type SectionWrapperComponent } from "@/storefront/SectionShell";
import { storefrontAnchors } from "@/storefront/sectionIcons";
import { SECTION_LABELS } from "@shared/storefront/sectionFields";
import {
  isStorefrontCartEnabled,
  type StorefrontConfig,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import {
  SHOWCASE_DEMO_CATEGORIES,
  SHOWCASE_DEMO_PRODUCTS,
  demoToShowcaseProduct,
  findDemoProduct,
} from "./showcase/demoData";
import { ShowcaseAnnouncement, ShowcaseHeader } from "./showcase/ShowcaseHeader";
import { ShowcaseHero } from "./showcase/ShowcaseHero";
import { ShowcaseSlider } from "./showcase/ShowcaseSlider";
import { ShowcaseProductGrid } from "./showcase/ShowcaseProductGrid";
import { ShowcasePromo } from "./showcase/ShowcasePromo";
import { ShowcaseCategories } from "./showcase/ShowcaseCategories";
import { ShowcaseBenefits } from "./showcase/ShowcaseBenefits";
import { ShowcaseFooter, ShowcaseSignature } from "./showcase/ShowcaseFooter";
import {
  SHOWCASE_WRAP,
  resolveShowcasePrice,
  str,
  type ShowcaseChipItem,
  type ShowcaseNavLink,
  type ShowcaseProduct,
} from "./showcase/types";

const LazyShowcaseProductLanding = lazy(async () => ({
  default: (await import("./showcase/ShowcaseProductLanding")).ShowcaseProductLanding,
}));

export function ShowcaseStorefront({
  config,
  storeName,
  allowDemo = false,
  SectionWrapper = SectionShell,
  highlightSectionId,
  onSelectSection,
}: {
  config: StorefrontConfig;
  storeName: string;
  /** True only in merchant previews (templates gallery / editors); defaults to false for public visitors. */
  allowDemo?: boolean;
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
  const categoriesQuery = trpc.categories.publicList.useQuery(undefined, { retry: false });
  const offersQuery = trpc.offers.publicList.useQuery(undefined, { retry: false });

  const realProducts = (productsQuery.data ?? []) as unknown as ShowcaseProduct[];
  const publicCategories = categoriesQuery.data ?? [];
  const offers = offersQuery.data ?? [];
  const isEmptyPublicStore =
    !productsQuery.isLoading && realProducts.length === 0 && !allowDemo;
  const isDemoMode =
    !productsQuery.isLoading && realProducts.length === 0 && Boolean(allowDemo);
  const showCart = isStorefrontCartEnabled(config);
  const anchors = useMemo(() => storefrontAnchors(config), [config]);

  const catalog = useMemo<ShowcaseProduct[]>(
    () => (isDemoMode ? SHOWCASE_DEMO_PRODUCTS.map(demoToShowcaseProduct) : realProducts),
    [isDemoMode, realProducts]
  );

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const p of realProducts) if (p.collectionName) set.add(p.collectionName);
    return Array.from(set).slice(0, 6);
  }, [realProducts]);

  const categoryChips = useMemo<ShowcaseChipItem[]>(() => {
    if (publicCategories.length > 0) {
      return publicCategories.map(c => ({ id: String(c.id), name: c.name, slug: c.slug }));
    }
    if (collections.length > 0) {
      return collections.map(name => ({ id: name, name }));
    }
    if (isDemoMode) {
      return SHOWCASE_DEMO_CATEGORIES.map(c => ({ id: c.id, name: c.name }));
    }
    return [];
  }, [publicCategories, collections, isDemoMode]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cat = activeCategory.trim().toLowerCase();
    return catalog.filter(p => {
      if (cat) {
        const hay = `${p.collectionName ?? ""} ${p.title} ${p.description}`.toLowerCase();
        if (!hay.includes(cat)) return false;
      }
      if (q) {
        const hay = `${p.title} ${p.description} ${p.collectionName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, search, activeCategory]);

  const sections = useMemo(
    () => [...config.sections].filter(s => s.enabled).sort((a, b) => a.order - b.order),
    [config.sections]
  );

  const navLinks = useMemo<ShowcaseNavLink[]>(() => {
    const links: ShowcaseNavLink[] = [];
    for (const s of sections) {
      if (s.type === "featured_products") {
        links.push({ label: str(s.settings.title, "وصل حديثاً"), target: "showcase-featured" });
      } else if (s.type === "product_grid") {
        links.push({ label: str(s.settings.title, "منتجاتنا"), target: "showcase-grid" });
      } else if (s.type === "categories") {
        links.push({ label: str(s.settings.title, "الفئات"), target: "showcase-categories" });
      } else if (s.type === "benefits" && (s.items?.length ?? 0) > 0) {
        links.push({ label: str(s.settings.title, "مزايا المتجر"), target: "showcase-benefits" });
      }
    }
    return links;
  }, [sections]);

  const isFiltering = Boolean(search.trim() || activeCategory.trim());
  const hasSlider = sections.some(s => s.type === "featured_products");
  const hasGrid = sections.some(s => s.type === "product_grid");

  const { sliderProducts, gridProducts } = useMemo(() => {
    if (isFiltering && hasGrid) return { sliderProducts: [], gridProducts: visible };
    if (hasSlider && hasGrid && visible.length > 3) {
      const split = Math.floor(visible.length / 2);
      return { sliderProducts: visible.slice(0, split), gridProducts: visible.slice(split) };
    }
    return { sliderProducts: visible, gridProducts: visible };
  }, [visible, isFiltering, hasSlider, hasGrid]);

  const openProduct = (product: ShowcaseProduct) => {
    if (product.isDemo) {
      if (allowDemo && product.slug) setPreviewDemoSlug(product.slug);
      return;
    }
    setLocation(`/p/${product.id}`);
  };

  const add = (product: ShowcaseProduct): boolean => {
    if (product.isDemo || product.id < 0) {
      toast.info("منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو طلبه");
      return false;
    }
    const { variant, price, compareAtPrice } = resolveShowcasePrice(product);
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
      <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F6F6F4)]">
        <span
          aria-label="جاري التحميل"
          className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E6E6E1)] border-t-[var(--sf-color-primary,#0F5C54)]"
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
        className="flex min-h-screen flex-col overflow-x-clip bg-[var(--sf-color-background,#F6F6F4)] text-[var(--sf-color-text,#18181B)]"
      >
        <header className="border-b border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div className={`${SHOWCASE_WRAP} flex min-h-[58px] items-center justify-between gap-3 py-2`}>
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--sf-color-primary,#0F5C54)] text-[14px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                {displayName.slice(0, 1)}
              </span>
              <span className="truncate text-[16px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)]">
                {displayName}
              </span>
            </div>
          </div>
        </header>

        <main className={`${SHOWCASE_WRAP} flex flex-1 items-center justify-center py-16 sm:py-24`}>
          <div className="w-full max-w-md rounded-[16px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] px-6 py-12 text-center">
            <h1 className="text-[22px] font-extrabold tracking-tight text-[var(--sf-color-text,#18181B)] sm:text-[26px]">
              {displayName}
            </h1>
            <p className="mt-3 text-[15px] font-medium text-[var(--sf-color-text-muted,#63636B)]">
              لا توجد منتجات متاحة حاليا
            </p>
          </div>
        </main>

        <ShowcaseFooter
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
          <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F6F6F4)]">
            <span
              aria-label="جاري التحميل"
              className="size-8 animate-spin rounded-full border-2 border-[var(--sf-color-border,#E6E6E1)] border-t-[var(--sf-color-primary,#0F5C54)]"
            />
          </div>
        }
      >
        <LazyShowcaseProductLanding
          mode="demo"
          demoProduct={findDemoProduct(previewDemoSlug)}
          templateInfo={{
            templateKey: "showcase",
            storeName: storeName.trim() || "المتجر",
            config,
          }}
          onBack={() => setPreviewDemoSlug(null)}
        />
      </Suspense>
    );
  }

  const activeFilterLabel = activeCategory || (search.trim() ? `بحث: ${search.trim()}` : "");
  const clearFilters = () => {
    setSearch("");
    setActiveCategory("");
  };

  const renderSection = (section: StorefrontSection) => {
    switch (section.type) {
      case "announcement":
        return <ShowcaseAnnouncement section={section} />;
      case "header":
        return (
          <ShowcaseHeader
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
          <ShowcaseHero
            section={section}
            storeName={storeName}
            fallbackProduct={catalog[0]}
            onNavigate={href => setLocation(href)}
          />
        );
      case "featured_products":
        return (
          <ShowcaseSlider
            section={section}
            products={sliderProducts}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
          />
        );
      case "product_grid":
        return (
          <ShowcaseProductGrid
            section={section}
            products={gridProducts}
            activeFilterLabel={activeFilterLabel}
            onClearFilter={isFiltering ? clearFilters : undefined}
            onOpenProduct={openProduct}
            onAddProduct={add}
            showCart={showCart}
          />
        );
      case "promo":
        return <ShowcasePromo section={section} featuredProduct={catalog[1] ?? catalog[0]} />;
      case "categories":
        return (
          <ShowcaseCategories
            section={section}
            publicCategories={publicCategories}
            collections={collections}
            loading={categoriesQuery.isLoading}
            isDemoMode={isDemoMode}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
            onSelectCategory={setActiveCategory}
          />
        );
      case "benefits":
        return <ShowcaseBenefits section={section} />;
      case "offers":
        return <StorefrontOffers section={section} offers={offers} template="showcase" />;
      case "newsletter":
        return null;
      case "footer":
        return (
          <ShowcaseFooter
            section={section}
            storeName={storeName}
            anchors={anchors}
            navLinks={navLinks}
          />
        );
      case "signature":
        return <ShowcaseSignature section={section} storeName={storeName} />;
      default:
        return null;
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F6F6F4)] text-[var(--sf-color-text,#18181B)]"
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
              <div className="border-b border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-accent-soft,#E6F2F0)]/70 py-2">
                <div className={`${SHOWCASE_WRAP} flex items-center justify-center gap-2 text-center text-[12px] font-medium text-[var(--sf-color-primary,#0F5C54)]`}>
                  <span className="rounded bg-[var(--sf-color-primary,#0F5C54)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                    تجريبي
                  </span>
                  <span>معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي</span>
                </div>
              </div>
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
