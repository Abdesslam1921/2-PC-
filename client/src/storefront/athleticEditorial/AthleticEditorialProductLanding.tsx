import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowRight,
  Banknote,
  Download,
  Info,
  Loader2,
  ShoppingBag,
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
import type { AthleticDemoProduct } from "./demoData";
import { ATHLETIC_WRAP, formatAthleticMoney } from "./types";

export type AthleticEditorialProductLandingProps =
  | {
      mode: "demo";
      demoProduct: AthleticDemoProduct | null;
      templateInfo: StorefrontTemplateInfo;
      onBack?: () => void;
    }
  | {
      mode: "live";
      rawId: string | undefined;
      templateInfo: StorefrontTemplateInfo;
    };

export function AthleticEditorialProductLanding(
  props: AthleticEditorialProductLandingProps
) {
  if (props.mode === "demo") {
    return (
      <AthleticDemoProductLanding
        demoProduct={props.demoProduct}
        templateInfo={props.templateInfo}
        onBack={props.onBack}
      />
    );
  }
  return (
    <AthleticLiveProductLanding
      rawId={props.rawId}
      templateInfo={props.templateInfo}
    />
  );
}

function AthleticPdpBrand({
  templateInfo,
}: {
  templateInfo: StorefrontTemplateInfo;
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
    <span className="inline-flex min-w-0 items-center gap-2.5">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={storeName}
          className="size-8 shrink-0 object-contain sm:size-9"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-[var(--sf-color-primary,#111111)] text-[14px] font-black text-[var(--sf-color-primary-foreground,#FFFFFF)]"
        >
          {storeName.slice(0, 1)}
        </span>
      )}
      <span className="truncate text-[15.5px] font-black tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[17px]">
        {storeName}
      </span>
    </span>
  );
}

function AthleticPdpHeader({
  templateInfo,
  onBack,
}: {
  templateInfo: StorefrontTemplateInfo;
  onBack: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E5E5E5)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_95%,transparent)] backdrop-blur-md">
      <div
        className={`${ATHLETIC_WRAP} flex min-h-[60px] items-center justify-between gap-4 py-2 lg:min-h-[68px]`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="العودة إلى الرئيسية"
          className="inline-flex min-h-11 min-w-0 items-center text-right"
        >
          <AthleticPdpBrand templateInfo={templateInfo} />
        </button>
        <button
          type="button"
          onClick={onBack}
          className="btn-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#E5E5E5)] px-4 text-[12.5px] font-bold text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
        >
          <ArrowRight className="size-4" strokeWidth={2.2} />
          <span>العودة للمتجر</span>
        </button>
      </div>
    </header>
  );
}

function AthleticPdpFooter({
  templateInfo,
}: {
  templateInfo: StorefrontTemplateInfo;
}) {
  return (
    <footer className="bg-[var(--sf-color-surface-raised,#111111)] text-[var(--sf-color-text-inverted,#FFFFFF)]">
      <div
        className={`${ATHLETIC_WRAP} flex flex-col items-center gap-4 py-10 text-center`}
      >
        <span className="text-[16px] font-black">
          {templateInfo.storeName.trim() || "المتجر"}
        </span>
        <StoreContactDetails
          className="text-center"
          labelClassName="text-white"
          valueClassName="text-white/75"
        />
        <StoreLegalLinks
          className="justify-center"
          linkClassName="text-[12.5px] text-white/75 hover:text-white"
        />
      </div>
    </footer>
  );
}

function AthleticNotAvailable({ onBrowseStore }: { onBrowseStore: () => void }) {
  return (
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FFFFFF)] p-6 text-center"
      >
        <div className="max-w-md border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] px-8 py-12">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text,#111111)]">
            <ShoppingBag className="size-6" strokeWidth={1.8} />
          </div>
          <h1 className="mt-5 text-[22px] font-black tracking-tight text-[var(--sf-color-text,#111111)]">
            هذا المنتج لم يعد متاحًا
          </h1>
          <p className="mt-3 text-[13.5px] leading-7 text-[var(--sf-color-text-muted,#59595E)]">
            ربما حُذف من الكتالوج أو توقف بيعه. تصفح بقية منتجات المتجر.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="btn-press mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] px-6 text-[13px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)]"
          >
            <span>تصفح المتجر</span>
            <ArrowRight className="size-4" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </StorefrontThemeRoot>
  );
}

function AthleticStickyMobileCta({
  priceLabel,
  onClick,
}: {
  priceLabel: string;
  onClick: () => void;
}) {
  return (
    <div
      data-testid="sticky-mobile-cta"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--sf-color-border,#E5E5E5)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_96%,transparent)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-6px_20px_rgba(17,17,17,0.06)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="shrink-0 text-right">
          <span className="block text-[10.5px] font-semibold text-[var(--sf-color-text-muted,#59595E)]">
            السعر
          </span>
          <span className="block text-[15px] font-black text-[var(--sf-color-text,#111111)] [font-family:var(--sf-font-price,var(--font-sans))]">
            {priceLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onClick}
          className="btn-press flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] px-4 text-[13px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)] active:scale-[0.98]"
        >
          <Banknote className="size-4 shrink-0" strokeWidth={2} />
          <span>اطلب الآن — الدفع عند الاستلام</span>
        </button>
      </div>
    </div>
  );
}

function AthleticDemoProductLanding({
  demoProduct,
  templateInfo,
  onBack,
}: {
  demoProduct: AthleticDemoProduct | null;
  templateInfo: StorefrontTemplateInfo;
  onBack?: () => void;
}) {
  const [, setLocation] = useLocation();
  const [imageIndex, setImageIndex] = useState(0);
  const showCart = isStorefrontCartEnabled(templateInfo.config);
  const handleBack = () => (onBack ? onBack() : setLocation("/store"));

  if (!demoProduct) {
    return <AthleticNotAvailable onBrowseStore={handleBack} />;
  }

  return (
    <StorePublicSettingsProvider>
      <StorefrontThemeRoot>
        <div
          dir="rtl"
          data-sf-pdp="athletic-editorial"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#FFFFFF)] pb-16 text-[var(--sf-color-text,#111111)]"
        >
          <AthleticPdpHeader templateInfo={templateInfo} onBack={handleBack} />

          <main>
            <div className={`${ATHLETIC_WRAP} pt-6`}>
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
              className={`${ATHLETIC_WRAP} grid gap-8 py-8 sm:py-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,0.92fr)] lg:gap-14`}
            >
              <div className="min-w-0">
                <ProductGallery
                  images={demoProduct.images}
                  title={demoProduct.title}
                  activeIndex={imageIndex}
                  onActiveIndexChange={setImageIndex}
                  imageFit="contain"
                  frameless
                  placeholderVariant="editorial"
                  placeholderEyebrow={demoProduct.category}
                  badge={
                    <span className="rounded-full bg-[var(--sf-color-surface-raised,#111111)] px-3 py-1 text-[11px] font-bold text-white">
                      تجريبي
                    </span>
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-2">
                <p className="text-[12px] font-extrabold text-[var(--sf-color-accent,#C83214)]">
                  {demoProduct.category}
                </p>
                <h1 className="mt-2 text-[26px] font-black leading-tight tracking-tight sm:text-[36px]">
                  {demoProduct.title}
                </h1>
                <p className="mt-4 text-[26px] font-black [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[30px]">
                  {formatAthleticMoney(demoProduct.price, demoProduct.currency)}
                </p>

                <div className="mt-7 space-y-4">
                  {showCart ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[13px] font-extrabold text-[var(--sf-color-text-muted,#59595E)] opacity-75"
                    >
                      <ShoppingCart className="size-4" strokeWidth={2} />
                      <span>إضافة إلى السلة (معاينة فقط)</span>
                    </button>
                  ) : null}

                  <div className="rounded-2xl border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 opacity-80">
                    <h2 className="text-[14.5px] font-black">
                      نموذج الطلب (معطّل في المعاينة)
                    </h2>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="mt-4 flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] text-[13px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] opacity-50"
                    >
                      <Banknote className="size-4" strokeWidth={2} />
                      <span>تأكيد الطلب والدفع عند الاستلام (معاينة فقط)</span>
                    </button>
                  </div>
                </div>

                {demoProduct.description ? (
                  <div className="mt-8 border-t border-[var(--sf-color-border,#E5E5E5)] pt-6">
                    <h2 className="text-[15px] font-black">عن المنتج</h2>
                    <p className="mt-2.5 text-[14px] leading-8 text-[var(--sf-color-text-muted,#59595E)]">
                      {demoProduct.description}
                    </p>
                  </div>
                ) : null}
              </div>
            </section>
          </main>

          <AthleticPdpFooter templateInfo={templateInfo} />
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}

function AthleticLiveProductLanding({
  rawId,
  templateInfo,
}: {
  rawId: string | undefined;
  templateInfo: StorefrontTemplateInfo;
}) {
  const [, setLocation] = useLocation();
  const cart = useOptionalCart();
  const addItem = cart?.addItem ?? (() => undefined);
  const id = Number(rawId);
  const validId = Boolean(rawId?.trim()) && Number.isInteger(id) && id > 0;
  const bootProduct = useMemo(
    () => (validId ? readBootProduct(id) : null),
    [id, validId]
  );
  const productQuery = trpc.products.publicGet.useQuery(
    { id },
    {
      enabled: validId,
      initialData: bootProduct ?? undefined,
      initialDataUpdatedAt: bootProduct ? Date.now() : undefined,
      staleTime: bootProduct ? 30_000 : 0,
    }
  );

  const [imageIndex, setImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<
    number | undefined
  >();
  const [selectedOfferId, setSelectedOfferId] = useState<number | undefined>();
  const [sharkDiscount, setSharkDiscount] = useState(0);
  const [showUpsellPopup, setShowUpsellPopup] = useState(false);
  const [acceptedUpsell, setAcceptedUpsell] = useState<boolean | null>(null);
  const upsellResumeRef = useRef(false);
  const [resumeSubmitToken, setResumeSubmitToken] = useState(0);
  const exitPopupRef = useRef<SharkCodExitPopupHandle | null>(null);
  const inlineCtaRef = useRef<HTMLButtonElement | null>(null);
  const [inlineCtaInView, setInlineCtaInView] = useState(true);
  const [orderFormInView, setOrderFormInView] = useState(false);

  const product = validId ? productQuery.data : null;
  const upsellProductQuery = trpc.products.publicGet.useQuery(
    { id: product?.upsellProductId ?? 0 },
    { enabled: Boolean(product?.upsellProductId) }
  );
  const upsellProduct = upsellProductQuery.data;

  const availableVariants = useMemo(
    () =>
      product?.variants.filter(
        variant =>
          variant.available &&
          (variant.stock > 0 ||
            product.continueSelling ||
            !product.trackInventory)
      ) ?? [],
    [product]
  );
  const selectedVariant =
    availableVariants.find(variant => variant.id === selectedVariantId) ??
    availableVariants[0];
  const price = product ? (selectedVariant?.price ?? product.price) : null;
  const activeOffers = useMemo(
    () =>
      product?.offers?.filter(
        offer =>
          offer.enabled &&
          (offer.maxUses === 0 || offer.usedCount < offer.maxUses)
      ) ?? [],
    [product]
  );
  const offerTiers = useMemo(
    () =>
      activeOffers.map(offer => ({
        ...offer,
        compareAtPrice:
          price != null ? String(Number(price) * offer.quantity) : null,
      })),
    [activeOffers, price]
  );
  const selectedOffer = activeOffers.find(
    offer => offer.id === selectedOfferId
  );
  const purchasePrice = selectedOffer?.price ?? price;
  const offerRemaining = selectedOffer
    ? selectedOffer.maxUses === 0
      ? 50
      : Math.max(1, selectedOffer.maxUses - selectedOffer.usedCount)
    : undefined;
  const compareAtPrice = product
    ? (selectedVariant?.compareAtPrice ?? product.compareAtPrice)
    : null;
  const available = product
    ? product.continueSelling ||
      !product.trackInventory ||
      (product.variants.length
        ? availableVariants.length > 0
        : product.inventory > 0)
    : false;
  const selectedImage = product
    ? (product.images[imageIndex] ?? product.images[0])
    : undefined;
  const discount =
    compareAtPrice && price && Number(compareAtPrice) > Number(price)
      ? Math.round(
          ((Number(compareAtPrice) - Number(price)) / Number(compareAtPrice)) *
            100
        )
      : null;
  const maxQuantity =
    product && product.trackInventory && !product.continueSelling
      ? (selectedVariant?.stock ?? product.inventory)
      : 50;
  const isDigital = product?.productKind === "digital";
  const canShowStickyCta = Boolean(available && purchasePrice && !isDigital);

  useEffect(() => {
    if (!canShowStickyCta || typeof IntersectionObserver === "undefined") {
      setOrderFormInView(false);
      setInlineCtaInView(true);
      return;
    }
    const orderTarget = document.getElementById("product-order-form");
    const ctaTarget = inlineCtaRef.current;
    const observers: IntersectionObserver[] = [];
    if (orderTarget) {
      const orderObs = new IntersectionObserver(
        entries => {
          setOrderFormInView(entries.some(entry => entry.isIntersecting));
        },
        { threshold: 0.12 }
      );
      orderObs.observe(orderTarget);
      observers.push(orderObs);
    }
    if (ctaTarget) {
      const ctaObs = new IntersectionObserver(
        entries => {
          setInlineCtaInView(entries.some(entry => entry.isIntersecting));
        },
        { threshold: 0.1 }
      );
      ctaObs.observe(ctaTarget);
      observers.push(ctaObs);
    }
    return () => {
      for (const obs of observers) obs.disconnect();
    };
  }, [canShowStickyCta, product?.id]);

  const addSelectedToCart = () => {
    if (!product || !purchasePrice) return;
    addItem({
      productId: product.id,
      productKind: product.productKind,
      variantId: selectedVariant?.id,
      title: product.title,
      imageUrl: selectedImage?.url ?? product.images[0]?.url,
      price: purchasePrice,
      compareAtPrice: selectedOffer
        ? (product.price ?? undefined)
        : (compareAtPrice ?? undefined),
      offerId: selectedOffer?.id,
      offerDescription: selectedOffer?.description,
      offerQuantity: selectedOffer?.quantity,
      offerMaxUses: selectedOffer?.maxUses,
      offerUsedCount: selectedOffer?.usedCount,
      freeDelivery: selectedOffer?.freeDelivery,
      maxQuantity: offerRemaining ?? maxQuantity,
    });
  };

  const upsellOffer = useUpsellOffer(
    upsellProduct ?? null,
    product?.upsellPrice,
    product?.upsellDiscountAmount,
    product?.upsellDiscountPercent
  );
  const hasUpsell =
    Boolean(product?.upsellProductId) &&
    Boolean(upsellOffer) &&
    product?.productKind !== "digital";
  const upsellLine =
    acceptedUpsell === true && upsellProduct && upsellOffer
      ? {
          productId: product!.upsellProductId!,
          priceOverride: upsellOffer.priceOverride,
          title: upsellProduct.title,
          imageUrl: upsellProduct.images?.[0]?.url,
        }
      : undefined;

  const handleOrderNowClick = () => {
    if (hasUpsell && acceptedUpsell === null) {
      setShowUpsellPopup(true);
      return;
    }
    document
      .getElementById("product-order-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (productQuery.isLoading) {
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#FFFFFF)]">
          <Loader2 className="size-8 animate-spin text-[var(--sf-color-primary,#111111)]" />
        </div>
      </StorefrontThemeRoot>
    );
  }
  if (!product) {
    return <AthleticNotAvailable onBrowseStore={() => setLocation("/store")} />;
  }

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
          data-sf-pdp="athletic-editorial"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#FFFFFF)] pb-32 text-[var(--sf-color-text,#111111)] lg:pb-16"
        >
          <AthleticPdpHeader
            templateInfo={templateInfo}
            onBack={handleBackToStore}
          />

          <main>
            <section
              className={`${ATHLETIC_WRAP} grid gap-8 py-6 sm:py-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,0.92fr)] lg:gap-14 lg:py-14`}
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
                  placeholderVariant="editorial"
                  placeholderEyebrow={
                    product.collectionName || product.productType || undefined
                  }
                  badge={
                    discount ? (
                      <span
                        dir="ltr"
                        className="rounded-full bg-[var(--sf-color-accent,#C83214)] px-3 py-1 text-[11px] font-extrabold text-white"
                      >
                        -{discount}%
                      </span>
                    ) : undefined
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-2">
                {product.collectionName || product.productType ? (
                  <p className="text-[12px] font-extrabold text-[var(--sf-color-accent,#C83214)]">
                    {product.collectionName || product.productType}
                  </p>
                ) : null}

                <h1 className="mt-2 text-[26px] font-black leading-tight tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[36px]">
                  {product.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <p className="text-[26px] font-black text-[var(--sf-color-text,#111111)] [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[30px]">
                    {formatAthleticMoney(purchasePrice, product.currency)}
                  </p>
                  {compareAtPrice && Number(compareAtPrice) > Number(price) ? (
                    <p className="text-[16px] font-semibold text-[var(--sf-color-text-muted,#59595E)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                      {formatAthleticMoney(
                        selectedOffer ? price : compareAtPrice,
                        product.currency
                      )}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-bold ${
                      available
                        ? "bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text,#111111)]"
                        : "bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text-muted,#59595E)]"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${
                        available ? "bg-[#1FA36B]" : "bg-[#9CA3AF]"
                      }`}
                    />
                    {available ? "متوفر حالياً" : "غير متوفر حالياً"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-color-surface-muted,#F5F5F5)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--sf-color-text,#111111)]">
                    {isDigital ? (
                      <>
                        <Download
                          className="size-3.5 text-[var(--sf-color-accent,#C83214)]"
                          strokeWidth={2}
                        />
                        <span>منتج رقمي</span>
                      </>
                    ) : (
                      <>
                        <Banknote
                          className="size-3.5 text-[var(--sf-color-accent,#C83214)]"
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
                    <p className="mt-2.5 text-[12.5px] font-bold text-[var(--sf-color-accent,#C83214)]">
                      الكمية المتبقية: {remaining}
                    </p>
                  );
                })()}

                {available && purchasePrice && !isDigital ? (
                  <button
                    ref={inlineCtaRef}
                    type="button"
                    onClick={handleOrderNowClick}
                    className="btn-press mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--sf-color-primary,#111111)] text-[13.5px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#2B2B30)] active:scale-[0.98] lg:hidden"
                  >
                    <Banknote className="size-4" strokeWidth={2} />
                    <span>اطلب الآن — الدفع عند الاستلام</span>
                  </button>
                ) : null}

                {availableVariants.length > 0 ? (
                  <div className="mt-7">
                    <p className="text-[13px] font-extrabold text-[var(--sf-color-text,#111111)]">
                      الخيارات المتاحة
                    </p>
                    <div
                      className="mt-3 flex flex-wrap gap-2"
                      role="group"
                      aria-label="الخيارات المتاحة"
                    >
                      {availableVariants.map(variant => (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          aria-pressed={selectedVariant?.id === variant.id}
                          className={`btn-press inline-flex min-h-11 items-center rounded-full border px-5 text-[13px] font-bold transition active:scale-[0.98] ${
                            selectedVariant?.id === variant.id
                              ? "border-[var(--sf-color-primary,#111111)] bg-[var(--sf-color-primary,#111111)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                              : "border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#111111)] hover:border-[var(--sf-color-primary,#111111)]"
                          }`}
                        >
                          {[variant.color, variant.size]
                            .filter(Boolean)
                            .join(" · ") || "الخيار الأساسي"}
                        </button>
                      ))}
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
                          className="btn-press mb-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--sf-color-primary,#111111)] bg-transparent text-[13.5px] font-extrabold text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)] active:scale-[0.98]"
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
                          price={formatAthleticMoney(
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
                          onSelectOffer={setSelectedOfferId}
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
                    <div className="rounded-xl border border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] p-5 text-[13.5px] font-bold text-[var(--sf-color-text-muted,#59595E)]">
                      هذا المنتج غير متاح للطلب حاليًا.
                    </div>
                  )}
                </div>
              </div>
            </section>

            {product.description ? (
              <section className={`${ATHLETIC_WRAP} pb-12 lg:pb-16`}>
                <div className="border-t border-[var(--sf-color-border,#E5E5E5)] pt-6 sm:pt-8">
                  <h2 className="text-[16px] font-black text-[var(--sf-color-text,#111111)]">
                    عن المنتج
                  </h2>
                  <p className="mt-3 max-w-3xl whitespace-pre-wrap text-[14px] leading-8 text-[var(--sf-color-text-muted,#59595E)]">
                    {product.description}
                  </p>
                </div>
              </section>
            ) : null}
          </main>

          <AthleticPdpFooter templateInfo={templateInfo} />

          <ContentGuard productId={product.id} />
          {stickyVisible && purchasePrice ? (
            <AthleticStickyMobileCta
              priceLabel={formatAthleticMoney(purchasePrice, product.currency)}
              onClick={handleOrderNowClick}
            />
          ) : null}
          <ContactBar productId={product.id} surface="product" />
          <MessageOrderWidget productId={product.id} />
          <SharkCodExitPopup
            ref={exitPopupRef}
            productId={product.id}
            onApplyDiscount={setSharkDiscount}
          />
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
                addItem({
                  productId: product!.upsellProductId!,
                  productKind: "physical",
                  title: upsellProduct?.title ?? "",
                  imageUrl: upsellProduct?.images?.[0]?.url,
                  price: upsellOffer?.priceOverride ?? "0.00",
                  maxQuantity: 1,
                });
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
