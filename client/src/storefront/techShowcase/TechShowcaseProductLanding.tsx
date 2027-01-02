import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowRight,
  Banknote,
  Download,
  Info,
  Loader2,
  Package,
  ShoppingCart,
} from "lucide-react";
import { ProductGallery } from "@/components/ProductGallery";
import {
  StorefrontThemeRoot,
  type StorefrontTemplateInfo,
} from "@/components/StorefrontThemeRoot";
import {
  StorePublicSettingsProvider,
  useStorePublicSettings,
} from "@/storefront/StorePublicSettingsContext";
import {
  StoreContactDetails,
  StoreLegalLinks,
} from "@/storefront/StoreLegalInfo";
import FloatingChatbot from "@/components/FloatingChatbot";
import { ContactBar } from "@/components/ContactBar";
import { ContentGuard } from "@/components/ContentGuard";
import { MessageOrderWidget } from "@/components/MessageOrderWidget";
import {
  CheckoutUpsellPopup,
  useUpsellOffer,
} from "@/components/CheckoutUpsellPopup";
import { DirectCodOrderForm } from "@/components/DirectCodOrderForm";
import { DigitalOrderForm } from "@/components/DigitalOrderForm";
import {
  SharkCodExitPopup,
  type SharkCodExitPopupHandle,
} from "@/components/SharkCodExitPopup";
import { trpc } from "@/lib/trpc";
import { readBootProduct } from "@/lib/productBoot";
import { useOptionalCart } from "@/contexts/CartContext";
import { isStorefrontCartEnabled } from "@shared/storefront/storefrontConfig";
import { TechShowcasePlaceholder } from "./TechShowcasePlaceholder";
import type { TechDemoProduct } from "./demoData";
import { formatTechMoney, TECH_WRAP } from "./types";

export type TechShowcaseProductLandingProps =
  | {
      mode: "demo";
      demoProduct: TechDemoProduct | null;
      templateInfo: StorefrontTemplateInfo;
      onBack?: () => void;
    }
  | {
      mode: "live";
      rawId: string | undefined;
      templateInfo: StorefrontTemplateInfo;
    };

export function TechShowcaseProductLanding(
  props: TechShowcaseProductLandingProps
) {
  if (props.mode === "demo") {
    return (
      <TechDemoProductLanding
        demoProduct={props.demoProduct}
        templateInfo={props.templateInfo}
        onBack={props.onBack}
      />
    );
  }
  return (
    <TechLiveProductLanding
      rawId={props.rawId}
      templateInfo={props.templateInfo}
    />
  );
}

function TechPdpHeader({
  templateInfo,
  onBack,
}: {
  templateInfo: StorefrontTemplateInfo;
  onBack: () => void;
}) {
  const publicSettings = useStorePublicSettings();
  const storeName =
    publicSettings.storeName.trim() ||
    templateInfo.storeName.trim() ||
    "المتجر";
  const headerSection = templateInfo.config?.sections?.find(
    section => section.type === "header"
  );
  const rawLogoUrl = headerSection?.settings?.logoUrl;
  const logoUrl =
    typeof rawLogoUrl === "string" && rawLogoUrl.trim()
      ? rawLogoUrl.trim()
      : "";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#DCE3EE)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_95%,transparent)] backdrop-blur-md">
      <div
        className={`${TECH_WRAP} flex min-h-[60px] items-center justify-between gap-4 py-2 lg:min-h-[68px]`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="العودة إلى الرئيسية"
          className="inline-flex min-h-11 min-w-0 items-center gap-2.5 text-right"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={storeName}
              className="size-8 shrink-0 rounded-lg object-contain"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--sf-color-primary,#0B1220)] text-[14px] font-black text-white"
            >
              {storeName.slice(0, 1)}
            </span>
          )}
          <span className="truncate text-[15.5px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)] sm:text-[17px]">
            {storeName}
          </span>
        </button>

        <button
          type="button"
          onClick={onBack}
          className="btn-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#DCE3EE)] px-4 text-[12.5px] font-bold text-[var(--sf-color-text,#0B1220)] transition hover:border-[var(--sf-color-accent,#1D4ED8)]"
        >
          <ArrowRight className="size-4" strokeWidth={2.2} />
          <span>العودة للمتجر</span>
        </button>
      </div>
    </header>
  );
}

function TechPdpFooter({
  templateInfo,
}: {
  templateInfo: StorefrontTemplateInfo;
}) {
  return (
    <footer className="bg-[var(--sf-color-surface-raised,#0B1220)] text-[var(--sf-color-text-inverted,#FFFFFF)]">
      <div
        className={`${TECH_WRAP} flex flex-col items-center gap-4 py-10 text-center`}
      >
        <span className="text-[16px] font-black">
          {templateInfo.storeName.trim() || "المتجر"}
        </span>
        <StoreContactDetails
          className="text-center"
          labelClassName="text-white"
          valueClassName="text-slate-300"
        />
        <StoreLegalLinks
          className="justify-center"
          linkClassName="text-[12.5px] text-slate-300 hover:text-white"
        />
      </div>
    </footer>
  );
}

function TechNotAvailable({ onBrowseStore }: { onBrowseStore: () => void }) {
  return (
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F4F6FA)] p-6 text-center"
      >
        <div className="max-w-md rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white px-8 py-12 shadow-xs">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--sf-color-surface-muted,#E8EDF5)] text-[var(--sf-color-text,#0B1220)]">
            <Package className="size-6" strokeWidth={1.8} />
          </div>
          <h1 className="mt-5 text-[22px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)]">
            هذا المنتج لم يعد متاحًا
          </h1>
          <p className="mt-3 text-[13.5px] leading-7 text-[var(--sf-color-text-muted,#475569)]">
            ربما حُذف من الكتالوج أو توقف بيعه. تصفح بقية منتجات المتجر.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="btn-press mt-7 inline-flex min-h-11 items-center rounded-full bg-[var(--sf-color-primary,#0B1220)] px-7 text-[13px] font-bold text-white transition hover:bg-[var(--sf-color-primary-hover,#1E293B)]"
          >
            تصفح المتجر
          </button>
        </div>
      </div>
    </StorefrontThemeRoot>
  );
}

function TechDemoProductLanding({
  demoProduct,
  templateInfo,
  onBack,
}: {
  demoProduct: TechDemoProduct | null;
  templateInfo: StorefrontTemplateInfo;
  onBack?: () => void;
}) {
  const [, setLocation] = useLocation();
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedOptId, setSelectedOptId] = useState<number | null>(
    demoProduct?.options[0]?.id ?? null
  );
  const showCart = isStorefrontCartEnabled(templateInfo.config);
  const handleBack = () => (onBack ? onBack() : setLocation("/store"));

  if (!demoProduct) {
    return <TechNotAvailable onBrowseStore={handleBack} />;
  }

  return (
    <StorePublicSettingsProvider>
      <StorefrontThemeRoot>
        <div
          dir="rtl"
          data-sf-pdp="tech-showcase"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F4F6FA)] pb-16 text-[var(--sf-color-text,#0B1220)]"
        >
          <TechPdpHeader templateInfo={templateInfo} onBack={handleBack} />

          <main>
            <div className={`${TECH_WRAP} pt-6`}>
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-[12.5px] font-medium leading-6 text-amber-950 sm:items-center"
              >
                <Info className="mt-0.5 size-4 shrink-0 text-amber-700 sm:mt-0" />
                <span>
                  منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو إرسال طلب
                </span>
              </div>
            </div>

            <section
              className={`${TECH_WRAP} grid gap-8 py-8 sm:py-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,0.92fr)] lg:gap-14`}
            >
              <div className="min-w-0">
                <ProductGallery
                  images={demoProduct.images}
                  title={demoProduct.title}
                  activeIndex={imageIndex}
                  onActiveIndexChange={setImageIndex}
                  imageFit="contain"
                  frameless
                  emptyPlaceholder={
                    <TechShowcasePlaceholder
                      kind="gallery"
                      title={demoProduct.title}
                      eyebrow={demoProduct.category}
                      caption="صورة المعاينة غير متوفرة حالياً"
                      compact
                      className="aspect-[16/10] rounded-2xl sm:aspect-[16/9]"
                    />
                  }
                  badge={
                    <span className="rounded-full bg-[#0B1220] px-3 py-1 text-[11px] font-bold text-white">
                      تجريبي
                    </span>
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-2">
                <p className="text-[12px] font-extrabold text-[var(--sf-color-accent,#1D4ED8)]">
                  {demoProduct.category}
                </p>
                <h1 className="mt-2 text-[26px] font-black leading-tight tracking-tight sm:text-[36px]">
                  {demoProduct.title}
                </h1>
                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <p className="text-[26px] font-black [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[30px]">
                    {formatTechMoney(demoProduct.price, "DZD")}
                  </p>
                  {demoProduct.compareAtPrice ? (
                    <p className="text-[16px] font-semibold text-[var(--sf-color-text-muted,#475569)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                      {formatTechMoney(demoProduct.compareAtPrice, "DZD")}
                    </p>
                  ) : null}
                </div>

                {demoProduct.options.length > 0 ? (
                  <div className="mt-7">
                    <p className="text-[13px] font-extrabold">الخيارات المتاحة</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {demoProduct.options.map(opt => {
                        const selected = selectedOptId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedOptId(opt.id)}
                            aria-pressed={selected}
                            className={`inline-flex min-h-11 items-center rounded-xl border-2 px-4 text-[13px] font-bold transition ${
                              selected
                                ? "border-[var(--sf-color-accent,#1D4ED8)] bg-[var(--sf-color-accent-soft,#EFF6FF)] text-[var(--sf-color-text,#0B1220)] ring-2 ring-[var(--sf-color-accent,#1D4ED8)]/20"
                                : "border-[var(--sf-color-border,#DCE3EE)] bg-white text-[var(--sf-color-text,#0B1220)] hover:border-[#93C5FD]"
                            }`}
                          >
                            {[opt.color, opt.size].filter(Boolean).join(" · ")}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {showCart ? (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="mt-6 flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-white text-[13px] font-bold text-[var(--sf-color-text-muted,#475569)] opacity-75"
                  >
                    <ShoppingCart className="size-4" strokeWidth={2} />
                    <span>للمعاينة فقط</span>
                  </button>
                ) : null}

                <div className="mt-8 rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white p-5">
                  <h2 className="text-[15px] font-black">عن المنتج</h2>
                  <p className="mt-2.5 text-[14px] leading-8 text-[var(--sf-color-text-muted,#475569)]">
                    {demoProduct.description}
                  </p>
                </div>
              </div>
            </section>
          </main>

          <TechPdpFooter templateInfo={templateInfo} />
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}

function TechLiveProductLanding({
  rawId,
  templateInfo,
}: {
  rawId: string | undefined;
  templateInfo: StorefrontTemplateInfo;
}) {
  const [, setLocation] = useLocation();
  const isDemoSlug = Boolean(rawId && /^demo-/i.test(rawId));
  const id = Number(rawId);
  const validId = !isDemoSlug && Number.isInteger(id) && id > 0;
  const cart = useOptionalCart();
  const bootProduct = useMemo(
    () => (validId ? readBootProduct(id) : null),
    [validId, id]
  );
  const productQuery = trpc.products.publicGet.useQuery(
    { id },
    {
      enabled: validId,
      initialData: bootProduct ?? undefined,
      staleTime: 30_000,
    }
  );
  const product = productQuery.data;

  const [selectedVariantId, setSelectedVariantId] = useState<
    number | undefined
  >(undefined);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [sharkDiscount, setSharkDiscount] = useState(0);
  const [showUpsellPopup, setShowUpsellPopup] = useState(false);
  const [acceptedUpsell, setAcceptedUpsell] = useState<boolean | null>(null);
  const [resumeSubmitToken, setResumeSubmitToken] = useState(0);
  const [orderFormInView, setOrderFormInView] = useState(false);
  const [inlineCtaInView, setInlineCtaInView] = useState(false);
  const inlineCtaRef = useRef<HTMLButtonElement>(null);
  const upsellResumeRef = useRef(false);
  const exitPopupRef = useRef<SharkCodExitPopupHandle>(null);

  const upsellProductQuery = trpc.products.publicGet.useQuery(
    { id: product?.upsellProductId ?? 0 },
    { enabled: Boolean(product?.upsellProductId) }
  );
  const upsellProduct = upsellProductQuery.data ?? null;

  const availableVariants = useMemo(
    () =>
      product?.variants.filter(
        variant =>
          variant.available &&
          (variant.stock > 0 ||
            !product.trackInventory ||
            product.continueSelling)
      ) ?? [],
    [product]
  );
  const selectedVariant =
    availableVariants.find(variant => variant.id === selectedVariantId) ??
    availableVariants[0];

  // Sync gallery image when merchant links a variant to a product imageId
  useEffect(() => {
    if (!product || !selectedVariant?.imageId) return;
    const matchIndex = product.images.findIndex(
      img => img.id === selectedVariant.imageId
    );
    if (matchIndex >= 0) setImageIndex(matchIndex);
  }, [product, selectedVariant?.imageId]);

  const price = product ? (selectedVariant?.price ?? product.price) : null;
  const compareAtPrice = product
    ? (selectedVariant?.compareAtPrice ?? product.compareAtPrice)
    : null;
  const selectedOffer =
    product?.offers?.find(offer => offer.id === selectedOfferId) ?? null;
  const purchasePrice = selectedOffer ? selectedOffer.price : price;
  const discount =
    compareAtPrice && price && Number(compareAtPrice) > Number(price)
      ? Math.round(
          ((Number(compareAtPrice) - Number(price)) / Number(compareAtPrice)) *
            100
        )
      : null;
  const isDigital = product?.productKind === "digital";
  const available = Boolean(
    product &&
      (isDigital ||
        !product.trackInventory ||
        product.continueSelling ||
        (product.variants.length
          ? availableVariants.length > 0
          : product.inventory > 0))
  );
  const canShowStickyCta = Boolean(available && purchasePrice && !isDigital);

  const selectedImage = product?.images[imageIndex] ?? product?.images[0];
  const offerTiers = useMemo(
    () =>
      (product?.offers ?? [])
        .filter(offer => offer.enabled)
        .map(offer => ({
          id: offer.id,
          description: offer.description,
          quantity: offer.quantity,
          price: offer.price,
          maxUses: offer.maxUses,
          usedCount: offer.usedCount,
          freeDelivery: Boolean(offer.freeDelivery),
        })),
    [product?.offers]
  );
  const offerRemaining =
    selectedOffer && selectedOffer.maxUses > 0
      ? Math.max(0, selectedOffer.maxUses - selectedOffer.usedCount)
      : undefined;
  const maxQuantity =
    product && product.trackInventory && !product.continueSelling
      ? (selectedVariant?.stock ?? product.inventory)
      : undefined;

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }
    const formEl = document.getElementById("product-order-form");
    const ctaEl = inlineCtaRef.current;
    if (!formEl && !ctaEl) return;
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.target === formEl) setOrderFormInView(entry.isIntersecting);
          if (entry.target === ctaEl) setInlineCtaInView(entry.isIntersecting);
        }
      },
      { threshold: 0.1 }
    );
    if (formEl) io.observe(formEl);
    if (ctaEl) io.observe(ctaEl);
    return () => io.disconnect();
  }, [canShowStickyCta]);

  const upsellOffer = useUpsellOffer(
    upsellProduct,
    product?.upsellPrice,
    product?.upsellDiscountAmount,
    product?.upsellDiscountPercent
  );
  const hasUpsell =
    Boolean(product?.upsellProductId) &&
    Boolean(upsellOffer) &&
    product?.productKind !== "digital";

  const upsellLine =
    acceptedUpsell === true && upsellOffer && upsellProduct
      ? {
          productId: product!.upsellProductId!,
          priceOverride: upsellOffer.priceOverride,
          title: upsellProduct.title,
          imageUrl: upsellProduct.images?.[0]?.url,
        }
      : undefined;

  const addSelectedToCart = () => {
    if (!product || !cart || !purchasePrice) return;
    cart.addItem({
      productId: product.id,
      productKind: product.productKind,
      variantId: selectedVariant?.id,
      title: product.title,
      imageUrl: selectedImage?.url ?? product.images[0]?.url,
      price: purchasePrice,
      compareAtPrice: compareAtPrice ?? undefined,
      maxQuantity: offerRemaining ?? maxQuantity,
      offerId: selectedOffer?.id,
      offerDescription: selectedOffer?.description,
      freeDelivery: selectedOffer?.freeDelivery,
    });
    setLocation("/store/cart");
  };

  const handleOrderNowClick = () => {
    if (hasUpsell && acceptedUpsell === null) {
      setShowUpsellPopup(true);
      return;
    }
    document
      .getElementById("product-order-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (!validId) {
    return <TechNotAvailable onBrowseStore={() => setLocation("/store")} />;
  }
  if (productQuery.isLoading) {
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F4F6FA)]">
          <Loader2 className="size-8 animate-spin text-[var(--sf-color-accent,#1D4ED8)]" />
        </div>
      </StorefrontThemeRoot>
    );
  }
  if (!product) {
    return <TechNotAvailable onBrowseStore={() => setLocation("/store")} />;
  }

  /**
   * STRICT «تفاصيل المنتج» rules:
   * - Only real, useful, non-duplicated fields: productType (when distinct),
   *   collectionName, and freeDelivery (when true & physical, matching COD form).
   * - Never repeats description, never shows sku or productKind, never repeats
   *   color/size options, never invents specs or box contents.
   * - Hidden completely when no rows remain.
   */
  const cleanCollection = product.collectionName?.trim() || "";
  const cleanType = product.productType?.trim() || "";
  const extraRows: Array<{ label: string; value: string }> = [];
  if (
    cleanType &&
    cleanType.toLowerCase() !== cleanCollection.toLowerCase()
  ) {
    extraRows.push({ label: "نوع المنتج", value: cleanType });
  }
  if (!isDigital && product.freeDelivery) {
    extraRows.push({ label: "التوصيل", value: "توصيل مجاني لهذا المنتج" });
  }
  const detailRows: Array<{ label: string; value: string }> =
    extraRows.length > 0
      ? [
          ...(cleanCollection
            ? [{ label: "الفئة", value: cleanCollection }]
            : []),
          ...extraRows,
        ]
      : [];

  const stickyVisible =
    canShowStickyCta && !orderFormInView && !inlineCtaInView;
  const showCart = isStorefrontCartEnabled(templateInfo.config);
  const handleBackToStore = () => {
    if (exitPopupRef.current) {
      exitPopupRef.current.attemptExit(() => setLocation("/store"));
      return;
    }
    setLocation("/store");
  };

  return (
    <StorePublicSettingsProvider>
      <StorefrontThemeRoot>
        <div
          dir="rtl"
          data-sf-pdp="tech-showcase"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F4F6FA)] pb-32 text-[var(--sf-color-text,#0B1220)] lg:pb-16"
        >
          <TechPdpHeader
            templateInfo={templateInfo}
            onBack={handleBackToStore}
          />

          <main>
            <section
              className={`${TECH_WRAP} grid gap-8 py-6 sm:py-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,0.92fr)] lg:gap-14 lg:py-14`}
            >
              <div className="min-w-0">
                <ProductGallery
                  images={product.images.map(image => ({
                    id: image.id,
                    url: image.url,
                    alt: image.altText || product.title,
                  }))}
                  title={product.title}
                  activeIndex={imageIndex}
                  onActiveIndexChange={setImageIndex}
                  imageFit="contain"
                  frameless
                  emptyPlaceholder={
                    <TechShowcasePlaceholder
                      kind="gallery"
                      title={product.title}
                      eyebrow={cleanCollection || cleanType || undefined}
                      caption="لا تتوفر صورة للمنتج حالياً"
                      compact
                      className="aspect-[16/10] rounded-2xl sm:aspect-[16/9]"
                    />
                  }
                  badge={
                    discount ? (
                      <span
                        dir="ltr"
                        className="rounded-full bg-[var(--sf-color-accent,#1D4ED8)] px-3 py-1 text-[11px] font-extrabold text-white"
                      >
                        -{discount}%
                      </span>
                    ) : undefined
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-2">
                {cleanCollection || cleanType ? (
                  <p className="text-[12px] font-extrabold text-[var(--sf-color-accent,#1D4ED8)]">
                    {cleanCollection || cleanType}
                  </p>
                ) : null}

                <h1 className="mt-2 text-[26px] font-black leading-tight tracking-tight sm:text-[36px]">
                  {product.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <p className="text-[26px] font-black [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[30px]">
                    {formatTechMoney(purchasePrice, product.currency)}
                  </p>
                  {compareAtPrice && Number(compareAtPrice) > Number(price) ? (
                    <p className="text-[16px] font-semibold text-[var(--sf-color-text-muted,#475569)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                      {formatTechMoney(
                        selectedOffer ? price : compareAtPrice,
                        product.currency
                      )}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-white px-3.5 py-1.5 text-[12px] font-bold">
                    <span
                      className={`size-2 rounded-full ${
                        available ? "bg-[#1FA36B]" : "bg-[#9CA3AF]"
                      }`}
                    />
                    {available ? "متوفر حالياً" : "غير متوفر حالياً"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-white px-3.5 py-1.5 text-[12px] font-bold">
                    {isDigital ? (
                      <>
                        <Download
                          className="size-3.5 text-[var(--sf-color-accent,#1D4ED8)]"
                          strokeWidth={2}
                        />
                        <span>منتج رقمي</span>
                      </>
                    ) : (
                      <>
                        <Banknote
                          className="size-3.5 text-[var(--sf-color-accent,#1D4ED8)]"
                          strokeWidth={2}
                        />
                        <span>الدفع عند الاستلام</span>
                      </>
                    )}
                  </span>
                </div>

                {(() => {
                  const remaining = selectedVariant
                    ? selectedVariant.stock
                    : product.inventory;
                  const threshold = selectedVariant
                    ? selectedVariant.showStockThreshold
                    : product.showStockThreshold;
                  const shouldShow =
                    remaining > 0 && threshold > 0 && remaining <= threshold;
                  if (!shouldShow) return null;
                  return (
                    <p className="mt-2.5 text-[12.5px] font-bold text-[var(--sf-color-accent,#1D4ED8)]">
                      الكمية المتبقية: {remaining}
                    </p>
                  );
                })()}

                {available && purchasePrice && !isDigital ? (
                  <button
                    ref={inlineCtaRef}
                    type="button"
                    onClick={handleOrderNowClick}
                    className="btn-press mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--sf-color-primary,#0B1220)] text-[13.5px] font-extrabold text-white transition hover:bg-[var(--sf-color-primary-hover,#1E293B)] active:scale-[0.98] lg:hidden"
                  >
                    <Banknote className="size-4" strokeWidth={2} />
                    <span>اطلب الآن — الدفع عند الاستلام</span>
                  </button>
                ) : null}

                {availableVariants.length > 0 ? (
                  <div className="mt-7">
                    <p className="text-[13px] font-extrabold">الخيارات المتاحة</p>
                    <div
                      className="mt-3 flex flex-wrap gap-2"
                      role="group"
                      aria-label="الخيارات المتاحة"
                    >
                      {availableVariants.map(variant => {
                        const selected = selectedVariant?.id === variant.id;
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => setSelectedVariantId(variant.id)}
                            aria-pressed={selected}
                            className={`btn-press inline-flex min-h-11 items-center rounded-xl border-2 px-5 text-[13px] font-bold transition active:scale-[0.98] ${
                              selected
                                ? "border-[var(--sf-color-accent,#1D4ED8)] bg-[var(--sf-color-accent-soft,#EFF6FF)] text-[var(--sf-color-text,#0B1220)] ring-2 ring-[var(--sf-color-accent,#1D4ED8)]/20"
                                : "border-[var(--sf-color-border,#DCE3EE)] bg-white text-[var(--sf-color-text,#0B1220)] hover:border-[#93C5FD]"
                            }`}
                          >
                            {[variant.color, variant.size]
                              .filter(Boolean)
                              .join(" · ") || "الخيار الأساسي"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="mt-8">
                  {available && purchasePrice ? (
                    <>
                      {!isDigital && showCart ? (
                        <button
                          type="button"
                          onClick={addSelectedToCart}
                          className="btn-press mb-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--sf-color-primary,#0B1220)] bg-transparent text-[13.5px] font-extrabold text-[var(--sf-color-text,#0B1220)] transition hover:bg-[var(--sf-color-primary,#0B1220)] hover:text-white active:scale-[0.98]"
                        >
                          <ShoppingCart className="size-4" strokeWidth={2} />
                          <span>
                            {selectedOffer
                              ? `إضافة ${selectedOffer.description} إلى السلة`
                              : "إضافة إلى السلة"}
                          </span>
                        </button>
                      ) : null}
                      {isDigital ? (
                        <DigitalOrderForm
                          productId={product.id}
                          productTitle={product.title}
                          price={formatTechMoney(
                            purchasePrice,
                            product.currency
                          )}
                          productImageUrl={
                            selectedImage?.url ?? product.images[0]?.url
                          }
                          onOrderSuccess={() =>
                            exitPopupRef.current?.deactivate()
                          }
                        />
                      ) : (
                        <DirectCodOrderForm
                          formId="product-order-form"
                          productId={product.id}
                          variantId={selectedVariant?.id}
                          offerId={selectedOffer?.id}
                          productTitle={product.title}
                          price={purchasePrice}
                          productImageUrl={
                            selectedImage?.url ?? product.images[0]?.url
                          }
                          productImageFit="contain"
                          framelessImage
                          maxQuantity={offerRemaining ?? maxQuantity}
                          offerTiers={offerTiers}
                          onSelectOffer={id => setSelectedOfferId(id ?? null)}
                          productFreeDelivery={Boolean(product.freeDelivery)}
                          discountPercent={sharkDiscount || undefined}
                          upsellLine={upsellLine}
                          onOrderSuccess={() =>
                            exitPopupRef.current?.deactivate()
                          }
                          upsellDecisionRequired={
                            hasUpsell && acceptedUpsell === null
                          }
                          onRequestUpsellDecision={() => {
                            upsellResumeRef.current = true;
                            setShowUpsellPopup(true);
                          }}
                          resumeSubmitToken={resumeSubmitToken}
                          showTrustStrip={false}
                        />
                      )}
                    </>
                  ) : (
                    <div className="rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white p-6 text-center text-[13.5px] font-bold text-[var(--sf-color-text-muted,#475569)]">
                      هذا المنتج غير متوفر للطلب حالياً.
                    </div>
                  )}
                </div>

                {detailRows.length > 0 ? (
                  <section
                    data-testid="tech-product-details"
                    className="mt-8 rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white p-5"
                  >
                    <h2 className="text-[15px] font-black text-[var(--sf-color-text,#0B1220)]">
                      تفاصيل المنتج
                    </h2>
                    <dl className="mt-3 divide-y divide-[var(--sf-color-border,#DCE3EE)]">
                      {detailRows.map(row => (
                        <div
                          key={row.label}
                          className="flex items-center justify-between gap-4 py-2.5 text-[13.5px]"
                        >
                          <dt className="font-semibold text-[var(--sf-color-text-muted,#475569)]">
                            {row.label}
                          </dt>
                          <dd className="font-extrabold text-[var(--sf-color-text,#0B1220)]">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}

                {product.description.trim() ? (
                  <section className="mt-6 rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-white p-5">
                    <h2 className="text-[15px] font-black text-[var(--sf-color-text,#0B1220)]">
                      عن المنتج
                    </h2>
                    <p className="mt-2.5 whitespace-pre-line text-[14px] leading-8 text-[var(--sf-color-text-muted,#475569)]">
                      {product.description}
                    </p>
                  </section>
                ) : null}
              </div>
            </section>
          </main>

          <TechPdpFooter templateInfo={templateInfo} />

          {stickyVisible ? (
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--sf-color-border,#DCE3EE)] bg-white/95 p-3 backdrop-blur-md lg:hidden">
              <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-[var(--sf-color-text-muted,#475569)]">
                    السعر
                  </p>
                  <p className="text-[16px] font-black [font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatTechMoney(purchasePrice, product.currency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOrderNowClick}
                  className="btn-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#0B1220)] px-6 text-[13px] font-extrabold text-white"
                >
                  <Banknote className="size-4" strokeWidth={2} />
                  <span>اطلب الآن</span>
                </button>
              </div>
            </div>
          ) : null}

          {showUpsellPopup ? (
            <CheckoutUpsellPopup
              product={
                upsellProduct
                  ? {
                      id: upsellProduct.id,
                      title: upsellProduct.title,
                      price: upsellProduct.price ?? null,
                      compareAtPrice: upsellProduct.compareAtPrice ?? null,
                      description: upsellProduct.description ?? null,
                      images:
                        upsellProduct.images?.map(image => ({
                          id: image.id,
                          url: image.url,
                          altText: image.altText ?? null,
                        })) ?? [],
                    }
                  : null
              }
              upsellPrice={product?.upsellPrice ?? null}
              upsellDiscountAmount={product?.upsellDiscountAmount ?? null}
              upsellDiscountPercent={product?.upsellDiscountPercent ?? null}
              viewType={product?.upsellViewType ?? "product"}
              landingPageId={product?.upsellLandingPageId ?? null}
              currency={product?.currency ?? "DZD"}
              onAccept={() => {
                setAcceptedUpsell(true);
                setShowUpsellPopup(false);
                if (cart) {
                  cart.addItem({
                    productId: product!.upsellProductId!,
                    productKind: "physical",
                    title: upsellProduct?.title ?? "",
                    imageUrl: upsellProduct?.images?.[0]?.url,
                    price: upsellOffer?.priceOverride ?? "0.00",
                    maxQuantity: 1,
                  });
                }
                if (upsellResumeRef.current) {
                  upsellResumeRef.current = false;
                  setResumeSubmitToken(token => token + 1);
                } else {
                  document
                    .getElementById("product-order-form")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }
              }}
              onDecline={() => {
                setAcceptedUpsell(false);
                setShowUpsellPopup(false);
                if (upsellResumeRef.current) {
                  upsellResumeRef.current = false;
                  setResumeSubmitToken(token => token + 1);
                } else {
                  document
                    .getElementById("product-order-form")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }
              }}
            />
          ) : null}

          <SharkCodExitPopup
            ref={exitPopupRef}
            productId={product.id}
            onApplyDiscount={setSharkDiscount}
          />
          <ContactBar productId={product.id} surface="product" />
          <ContentGuard productId={product.id} />
          <MessageOrderWidget productId={product.id} />
          <FloatingChatbot
            audience="buyer"
            variant="compact"
            positionClassName={
              stickyVisible
                ? "bottom-[88px] left-3 lg:bottom-5 lg:left-5"
                : "bottom-4 left-3 lg:bottom-5 lg:left-5"
            }
          />
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}
