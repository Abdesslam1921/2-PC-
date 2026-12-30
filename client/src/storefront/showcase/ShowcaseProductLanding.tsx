import { ProductGallery } from "@/components/ProductGallery";
import {
  StorefrontThemeRoot,
  type StorefrontTemplateInfo,
} from "@/components/StorefrontThemeRoot";
import type { ShowcaseDemoProduct } from "@/storefront/showcase/demoData";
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
import { SharkCodExitPopup } from "@/components/SharkCodExitPopup";
import type { SharkCodExitPopupHandle } from "@/components/SharkCodExitPopup";
import { trpc } from "@/lib/trpc";
import { readBootProduct } from "@/lib/productBoot";
import { useOptionalCart } from "@/contexts/CartContext";
import { isStorefrontCartEnabled } from "@shared/storefront/storefrontConfig";
import {
  ArrowRight,
  Banknote,
  Download,
  Info,
  Loader2,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";

const formatPrice = (value: string | null | undefined, currency = "DZD") =>
  value
    ? `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(Number(value))} ${currency === "EUR" ? "€" : currency === "USD" ? "$" : "دج"}`
    : "السعر غير محدد";

export type ShowcaseProductLandingProps =
  | {
      mode: "demo";
      demoProduct: ShowcaseDemoProduct | null;
      templateInfo: StorefrontTemplateInfo;
      onBack?: () => void;
    }
  | {
      mode: "live";
      rawId: string | undefined;
      templateInfo: StorefrontTemplateInfo;
    };

export function ShowcaseProductLanding(props: ShowcaseProductLandingProps) {
  if (props.mode === "demo") {
    return (
      <ShowcaseDemoProductLanding
        demoProduct={props.demoProduct}
        templateInfo={props.templateInfo}
        onBack={props.onBack}
      />
    );
  }
  return (
    <ShowcaseLiveProductLanding
      rawId={props.rawId}
      templateInfo={props.templateInfo}
    />
  );
}

function ShowcasePdpBrand({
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
  const initial = storeName.trim().slice(0, 1) || "م";

  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={storeName}
          className="size-9 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--sf-color-primary,#0F5C54)] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)]"
        >
          {initial}
        </span>
      )}
      <span className="truncate text-sm font-extrabold text-[var(--sf-color-text,#18181B)] sm:text-base">
        {storeName}
      </span>
    </span>
  );
}

function ShowcasePdpHeader({
  templateInfo,
  onBack,
}: {
  templateInfo: StorefrontTemplateInfo;
  onBack: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E6E6E1)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_92%,transparent)] px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 min-w-0 items-center text-right"
        >
          <ShowcasePdpBrand templateInfo={templateInfo} />
        </button>
        <button
          type="button"
          onClick={onBack}
          className="btn-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-extrabold text-[var(--sf-color-text-muted,#63636B)] hover:border-[var(--sf-color-border,#E6E6E1)] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)] active:scale-[0.98]"
        >
          <ArrowRight className="size-4" />
          العودة للمتجر
        </button>
      </div>
    </header>
  );
}

function ShowcasePdpFooter({
  templateInfo,
}: {
  templateInfo: StorefrontTemplateInfo;
}) {
  return (
    <footer className="border-t border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-8 text-center sm:px-6">
        <ShowcasePdpBrand templateInfo={templateInfo} />
        <StoreContactDetails
          className="text-center"
          labelClassName="text-[var(--sf-color-text-muted,#63636B)]"
          valueClassName="text-[var(--sf-color-text-muted,#63636B)]"
        />
        <StoreLegalLinks
          className="justify-center"
          linkClassName="text-xs font-extrabold text-[var(--sf-color-text-muted,#63636B)] hover:text-[var(--sf-color-primary,#0F5C54)]"
        />
      </div>
    </footer>
  );
}

function ShowcaseNotAvailable({ onBrowseStore }: { onBrowseStore: () => void }) {
  return (
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F6F6F4)] p-6 text-center"
      >
        <div className="animate-fade-up">
          <div className="mx-auto grid size-16 place-items-center rounded-[16px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-primary,#0F5C54)]">
            <ShoppingBag className="size-7" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-[var(--sf-color-text,#18181B)]">
            هذا المنتج لم يعد متاحًا
          </h1>
          <p className="mt-3 text-sm leading-7 text-[var(--sf-color-text-muted,#63636B)]">
            ربما حُذف من الكتالوج أو توقف بيعه. تصفح بقية منتجات المتجر.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="btn-press mt-6 inline-flex h-11 items-center gap-2 rounded-2xl bg-[var(--sf-color-primary,#0F5C54)] px-5 text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta active:scale-[0.98]"
          >
            تصفح المتجر
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </StorefrontThemeRoot>
  );
}

function ShowcaseStickyMobileCta({
  priceLabel,
  onClick,
}: {
  priceLabel: string;
  onClick: () => void;
}) {
  return (
    <div
      data-testid="sticky-mobile-cta"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--sf-color-border,#E6E6E1)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_96%,transparent)] px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(18,30,25,0.08)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="shrink-0 text-right">
          <span className="block text-[10px] font-bold text-[var(--sf-color-text-muted,#63636B)]">
            السعر
          </span>
          <span className="block text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))] [font-family:var(--sf-font-price,var(--font-sans))]">
            {priceLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onClick}
          className="btn-press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,#0F5C54)] px-4 text-xs font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta active:scale-[0.98] sm:text-sm"
        >
          <Banknote className="size-4 shrink-0" />
          <span>اطلب الآن — الدفع عند الاستلام</span>
        </button>
      </div>
    </div>
  );
}

function ShowcaseDemoProductLanding({
  demoProduct,
  templateInfo,
  onBack,
}: {
  demoProduct: ShowcaseDemoProduct | null;
  templateInfo: StorefrontTemplateInfo;
  onBack?: () => void;
}) {
  const [, setLocation] = useLocation();
  const [imageIndex, setImageIndex] = useState(0);
  const showCart = isStorefrontCartEnabled(templateInfo.config);
  const handleBack = () => (onBack ? onBack() : setLocation("/store"));

  if (!demoProduct) {
    return <ShowcaseNotAvailable onBrowseStore={handleBack} />;
  }

  const discount =
    demoProduct.compareAtPrice &&
    Number(demoProduct.compareAtPrice) > Number(demoProduct.price)
      ? Math.round(
          ((Number(demoProduct.compareAtPrice) - Number(demoProduct.price)) /
            Number(demoProduct.compareAtPrice)) *
            100
        )
      : null;

  return (
    <StorePublicSettingsProvider>
      <StorefrontThemeRoot>
        <div
          dir="rtl"
          data-sf-pdp="showcase"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F6F6F4)] pb-16 text-[var(--sf-color-text,#18181B)]"
        >
          <ShowcasePdpHeader
            templateInfo={templateInfo}
            onBack={handleBack}
          />

          <main>
            <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-950 sm:items-center sm:text-sm"
              >
                <Info className="mt-0.5 size-4 shrink-0 text-amber-700 sm:mt-0" />
                <span>
                  منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو إرسال طلب
                </span>
              </div>
            </div>

            <section className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-6 sm:py-9 lg:grid-cols-[minmax(0,1.02fr)_minmax(360px,.98fr)] lg:gap-12">
              <div className="min-w-0">
                <ProductGallery
                  images={demoProduct.images}
                  title={demoProduct.title}
                  activeIndex={imageIndex}
                  onActiveIndexChange={setImageIndex}
                  badge={
                    <>
                      <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950">
                        تجريبي
                      </span>
                      {discount ? (
                        <span className="rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-3 py-1 text-xs font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                          خصم {discount}%
                        </span>
                      ) : null}
                    </>
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-1">
                <p className="text-xs font-extrabold tracking-[.08em] text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]">
                  {demoProduct.category}
                </p>
                <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-[-.02em] text-[var(--sf-color-text,#18181B)] sm:text-4xl">
                  {demoProduct.title}
                </h1>

                <div className="mt-4 flex items-end gap-3">
                  <p className="text-3xl font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))] [font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(demoProduct.price, demoProduct.currency)}
                  </p>
                  {demoProduct.compareAtPrice &&
                    Number(demoProduct.compareAtPrice) >
                      Number(demoProduct.price) && (
                      <p className="pb-1 text-base font-bold text-[var(--sf-color-text-muted,#63636B)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                        {formatPrice(
                          demoProduct.compareAtPrice,
                          demoProduct.currency
                        )}
                      </p>
                    )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950">
                    <span className="size-1.5 rounded-full bg-amber-500" />
                    تجريبي — للمعاينة فقط
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-extrabold text-[var(--sf-color-text,#18181B)]">
                    <Banknote className="size-3.5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]" />
                    الدفع عند الاستلام
                  </span>
                </div>

                <div className="mt-7 space-y-4">
                  {showCart ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] text-sm font-extrabold text-[var(--sf-color-text-muted,#63636B)] opacity-70"
                    >
                      <ShoppingCart className="size-4" />
                      إضافة إلى السلة (غير متاحة للمنتج التجريبي)
                    </button>
                  ) : null}

                  <section
                    aria-label="معاينة نموذج الطلب"
                    className="overflow-hidden rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] opacity-80"
                  >
                    <div className="border-b border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] p-5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-color-text,#18181B)] px-2.5 py-1 text-[10px] font-extrabold text-white">
                        معاينة نموذج الدفع عند الاستلام
                      </span>
                      <h2 className="mt-2 text-lg font-extrabold text-[var(--sf-color-text,#18181B)]">
                        نموذج الطلب السريع (معطّل في المعاينة)
                      </h2>
                    </div>
                    <fieldset disabled className="space-y-3.5 p-5">
                      <div>
                        <label className="block text-xs font-extrabold text-[var(--sf-color-text,#18181B)]">
                          الاسم واللقب
                        </label>
                        <input
                          type="text"
                          readOnly
                          placeholder="الاسم واللقب"
                          className="mt-1.5 h-11 w-full rounded-xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-3.5 text-sm text-[var(--sf-color-text-muted,#63636B)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold text-[var(--sf-color-text,#18181B)]">
                          رقم الهاتف
                        </label>
                        <input
                          type="tel"
                          readOnly
                          placeholder="05xxxxxxxx"
                          className="mt-1.5 h-11 w-full rounded-xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-3.5 text-sm text-[var(--sf-color-text-muted,#63636B)]"
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          readOnly
                          placeholder="الولاية"
                          aria-label="الولاية"
                          className="h-11 w-full rounded-xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-3.5 text-sm text-[var(--sf-color-text-muted,#63636B)]"
                        />
                        <input
                          type="text"
                          readOnly
                          placeholder="البلدية"
                          aria-label="البلدية"
                          className="h-11 w-full rounded-xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-3.5 text-sm text-[var(--sf-color-text-muted,#63636B)]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="mt-2 flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,#0F5C54)] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] opacity-50"
                      >
                        <Banknote className="size-4" />
                        تأكيد الطلب والدفع عند الاستلام (معاينة فقط)
                      </button>
                    </fieldset>
                  </section>
                </div>
              </div>
            </section>

            {demoProduct.description ? (
              <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
                <div className="rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 sm:p-7">
                  <h2 className="text-base font-extrabold text-[var(--sf-color-text,#18181B)]">
                    عن المنتج
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-[var(--sf-color-text-muted,#63636B)]">
                    {demoProduct.description}
                  </p>
                </div>
              </section>
            ) : null}
          </main>

          <ShowcasePdpFooter templateInfo={templateInfo} />
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}

function ShowcaseLiveProductLanding({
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
      return;
    }
    const target = document.getElementById("product-order-form");
    if (!target) return;
    const observer = new IntersectionObserver(
      entries => {
        setOrderFormInView(entries.some(entry => entry.isIntersecting));
      },
      { threshold: 0.12 }
    );
    observer.observe(target);
    return () => observer.disconnect();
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
  const handleBackToStore = () => {
    if (exitPopupRef.current) {
      exitPopupRef.current.attemptExit(() => setLocation("/store"));
      return;
    }
    setLocation("/store");
  };
  const showCart = isStorefrontCartEnabled(templateInfo.config);

  if (productQuery.isLoading) {
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,#F6F6F4)]">
          <Loader2 className="size-8 animate-spin text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]" />
        </div>
      </StorefrontThemeRoot>
    );
  }
  if (!product) {
    return <ShowcaseNotAvailable onBrowseStore={() => setLocation("/store")} />;
  }

  const stickyVisible = canShowStickyCta && !orderFormInView;

  return (
    <StorePublicSettingsProvider>
      <StorefrontThemeRoot>
        <div
          dir="rtl"
          data-sf-pdp="showcase"
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,#F6F6F4)] pb-36 text-[var(--sf-color-text,#18181B)] lg:pb-16"
        >
          <ShowcasePdpHeader
            templateInfo={templateInfo}
            onBack={handleBackToStore}
          />

          <main>
            <section className="mx-auto grid max-w-7xl gap-7 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(360px,.98fr)] lg:gap-12">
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
                  badge={
                    discount ? (
                      <span className="rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-3 py-1 text-xs font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-sm">
                        خصم {discount}%
                      </span>
                    ) : undefined
                  }
                />
              </div>

              <div className="min-w-0 lg:pt-1">
                {(product.collectionName || product.productType) && (
                  <p className="text-xs font-extrabold tracking-[.08em] text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]">
                    {product.collectionName || product.productType}
                  </p>
                )}
                <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-[-.02em] text-[var(--sf-color-text,#18181B)] sm:text-4xl">
                  {product.title}
                </h1>
                <div className="mt-4 flex items-end gap-3">
                  <p className="text-3xl font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))] [font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(purchasePrice, product.currency)}
                  </p>
                  {compareAtPrice && Number(compareAtPrice) > Number(price) && (
                    <p className="pb-1 text-base font-bold text-[var(--sf-color-text-muted,#63636B)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                      {formatPrice(
                        selectedOffer ? price : compareAtPrice,
                        product.currency
                      )}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-extrabold ${
                      available
                        ? "bg-[var(--sf-color-accent-soft,#E6F2F0)] text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]"
                        : "bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]"
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${available ? "bg-[#1FA36B]" : "bg-[var(--sf-color-border,#AEB7B1)]"}`}
                    />
                    {available ? "متوفر — اطلبه الآن" : "غير متوفر حاليًا"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-extrabold text-[var(--sf-color-text,#18181B)]">
                    {isDigital ? (
                      <>
                        <Download className="size-3.5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]" />
                        منتج رقمي
                      </>
                    ) : (
                      <>
                        <Banknote className="size-3.5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]" />
                        الدفع عند الاستلام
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
                    <p className="mt-2 text-xs font-bold text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]">
                      الكمية المتبقية: {remaining}
                    </p>
                  );
                })()}

                {available && purchasePrice && !isDigital && (
                  <button
                    type="button"
                    onClick={handleOrderNowClick}
                    className="btn-press mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,#0F5C54)] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta active:scale-[0.98] lg:hidden"
                  >
                    <Banknote className="size-4" />
                    اطلب الآن — الدفع عند الاستلام
                  </button>
                )}

                {availableVariants.length > 0 && (
                  <div className="mt-6">
                    <p className="text-sm font-extrabold text-[var(--sf-color-text,#18181B)]">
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
                          className={`btn-press inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-xs font-extrabold active:scale-[0.98] ${
                            selectedVariant?.id === variant.id
                              ? "border-[var(--sf-color-primary,#0F5C54)] bg-[var(--sf-color-accent-soft,#E6F2F0)] text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))]"
                              : "border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text-muted,#63636B)] hover:border-[var(--sf-color-text-muted,#63636B)]"
                          }`}
                        >
                          {[variant.color, variant.size]
                            .filter(Boolean)
                            .join(" · ") || "الخيار الأساسي"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-7">
                  {available && purchasePrice ? (
                    <>
                      {!isDigital && showCart && (
                        <button
                          type="button"
                          onClick={addSelectedToCart}
                          className="btn-press mb-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,#0F5C54))] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)] active:scale-[0.98]"
                        >
                          <ShoppingCart className="size-4" />
                          {selectedOffer
                            ? `إضافة ${selectedOffer.description} إلى السلة`
                            : "إضافة إلى السلة"}
                        </button>
                      )}
                      {isDigital ? (
                        <DigitalOrderForm
                          productId={product.id}
                          productTitle={product.title}
                          price={formatPrice(purchasePrice, product.currency)}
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
                    <div className="rounded-2xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] p-5 text-sm font-bold text-[var(--sf-color-text-muted,#63636B)]">
                      هذا المنتج غير متاح للطلب حاليًا.
                    </div>
                  )}
                </div>
              </div>
            </section>

            {product.description ? (
              <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
                <div className="rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 sm:p-7">
                  <h2 className="text-base font-extrabold text-[var(--sf-color-text,#18181B)]">
                    عن المنتج
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-[var(--sf-color-text-muted,#63636B)]">
                    {product.description}
                  </p>
                </div>
              </section>
            ) : null}
          </main>

          <ShowcasePdpFooter templateInfo={templateInfo} />

          <ContentGuard productId={product.id} />
          {stickyVisible && purchasePrice ? (
            <ShowcaseStickyMobileCta
              priceLabel={formatPrice(purchasePrice, product.currency)}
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
                ? "bottom-[92px] left-3 lg:bottom-5 lg:left-5"
                : "bottom-4 left-3 lg:bottom-5 lg:left-5"
            }
          />
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}
