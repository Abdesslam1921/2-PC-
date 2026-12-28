import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { StorefrontOffers } from "@/storefront/OfferSection";
import { SectionShell, type SectionWrapperComponent } from "@/storefront/SectionShell";
import { storefrontAnchors } from "@/storefront/sectionIcons";
import { SECTION_LABELS } from "@shared/storefront/sectionFields";
import type { StorefrontConfig, StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseAnnouncement, ShowcaseHeader } from "./showcase/ShowcaseHeader";
import { ShowcaseHero } from "./showcase/ShowcaseHero";
import { ShowcaseSlider } from "./showcase/ShowcaseSlider";
import { ShowcaseProductGrid } from "./showcase/ShowcaseProductGrid";
import { ShowcasePromo } from "./showcase/ShowcasePromo";
import { ShowcaseCategories } from "./showcase/ShowcaseCategories";
import { ShowcaseBenefits } from "./showcase/ShowcaseBenefits";
import { ShowcaseFooter, ShowcaseNewsletter, ShowcaseSignature } from "./showcase/ShowcaseFooter";
import { resolveShowcasePrice, type ShowcaseProduct } from "./showcase/types";

export function ShowcaseStorefront({
  config,
  storeName,
  SectionWrapper = SectionShell,
  highlightSectionId,
  onSelectSection,
}: {
  config: StorefrontConfig;
  storeName: string;
  SectionWrapper?: SectionWrapperComponent;
  highlightSectionId?: string | null;
  onSelectSection?: (id: string, fieldKey?: string | null) => void;
}) {
  const [, setLocation] = useLocation();
  const { addItem, itemCount } = useCart();
  const [search, setSearch] = useState("");
  const productsQuery = trpc.products.publicList.useQuery();
  const categoriesQuery = trpc.categories.publicList.useQuery(undefined, { retry: false });
  const offersQuery = trpc.offers.publicList.useQuery(undefined, { retry: false });

  const products = (productsQuery.data ?? []) as unknown as ShowcaseProduct[];
  const publicCategories = categoriesQuery.data ?? [];
  const anchors = useMemo(() => storefrontAnchors(config), [config]);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) if (p.collectionName) set.add(p.collectionName);
    return Array.from(set).slice(0, 4);
  }, [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      p => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [products, search]);

  const add = (product: ShowcaseProduct) => {
    const { variant, price, compareAtPrice } = resolveShowcasePrice(product);
    if (!price) return;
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
  };

  if (productsQuery.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FFFFFF)]">
        <Loader2 className="size-8 animate-spin text-[var(--sf-color-primary,#D62828)]" />
      </div>
    );
  }

  const sections = [...config.sections].filter(s => s.enabled).sort((a, b) => a.order - b.order);
  const openProduct = (id: number) => setLocation(`/p/${id}`);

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
            itemCount={itemCount}
            onOpenCart={() => setLocation("/store/cart")}
          />
        );
      case "hero":
        return <ShowcaseHero section={section} storeName={storeName} fallbackProduct={products[0]} />;
      case "featured_products":
        return (
          <ShowcaseSlider
            section={section}
            products={visible}
            onOpenProduct={openProduct}
            onAddProduct={add}
          />
        );
      case "product_grid":
        return (
          <ShowcaseProductGrid
            section={section}
            products={visible}
            onOpenProduct={openProduct}
            onAddProduct={add}
          />
        );
      case "promo":
        return <ShowcasePromo section={section} featuredProduct={products[1] ?? products[0]} />;
      case "categories":
        return (
          <ShowcaseCategories
            section={section}
            publicCategories={publicCategories}
            collections={collections}
            loading={categoriesQuery.isLoading}
            onOpenCategory={slug => setLocation(`/store/category/${slug}`)}
            onFilterSearch={setSearch}
          />
        );
      case "benefits":
        return <ShowcaseBenefits section={section} />;
      case "offers":
        return (
          <StorefrontOffers
            section={section}
            offers={offersQuery.data ?? []}
            template="showcase"
          />
        );
      case "newsletter":
        return <ShowcaseNewsletter section={section} />;
      case "footer":
        return <ShowcaseFooter section={section} storeName={storeName} anchors={anchors} />;
      case "signature":
        return <ShowcaseSignature section={section} storeName={storeName} />;
      default:
        return null;
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#FFFFFF)] text-[var(--sf-color-text,#0F172A)]"
    >
      {sections.map(section => {
        const content = renderSection(section);
        if (!content) return null;
        return (
          <SectionWrapper
            key={section.id}
            id={section.id}
            label={SECTION_LABELS[section.type]}
            settings={section.settings}
            highlight={highlightSectionId === section.id}
            onSelect={onSelectSection}
          >
            {content}
          </SectionWrapper>
        );
      })}
    </div>
  );
}
