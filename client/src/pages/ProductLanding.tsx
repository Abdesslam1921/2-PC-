import { BrandLockup } from "@/components/BrandLockup";
import { ProductGallery } from "@/components/ProductGallery";
import { StorefrontThemeRoot } from "@/components/StorefrontThemeRoot";
import {
  findDemoProduct,
  type ShowcaseDemoProduct,
} from "@/storefront/showcase/demoData";
import { StorePublicSettingsProvider } from "@/storefront/StorePublicSettingsContext";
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
import { trpc } from "@/lib/trpc";
import { readBootProduct } from "@/lib/productBoot";
import { useOptionalCart } from "@/contexts/CartContext";
import {
  ArrowRight,
  Banknote,
  ChevronDown,
  Download,
  Info,
  Loader2,
  PhoneCall,
  Quote,
  RotateCcw,
  ShoppingBag,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import type { SharkCodExitPopupHandle } from "@/components/SharkCodExitPopup";

const formatPrice = (value: string | null | undefined, currency = "DZD") =>
  value
    ? `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(Number(value))} ${currency === "EUR" ? "€" : currency === "USD" ? "$" : "دج"}`
    : "السعر غير محدد";

export default function ProductLanding() {
  const [, params] = useRoute("/p/:id");
  const rawId = params?.id;
  if (rawId?.startsWith("demo-")) {
    return <DemoProductLanding demoProduct={findDemoProduct(rawId)} />;
  }
  return <LiveProductLanding rawId={rawId} />;
}

function ProductNotAvailable({ onBrowseStore }: { onBrowseStore: () => void }) {
  return (
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[var(--sf-color-background,var(--paper))] p-6 text-center"
      >
        <div className="animate-fade-up">
          <div className="mx-auto grid size-16 place-items-center rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]">
            <ShoppingBag className="size-7" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-[var(--sf-color-text,var(--ink))]">
            هذا المنتج لم يعد متاحًا
          </h1>
          <p className="mt-3 text-sm leading-7 text-[var(--sf-color-text-muted,#6F7A74)]">
            ربما حُذف من الكتالوج أو توقف بيعه. تصفح بقية منتجات المتجر.
          </p>
          <button
            onClick={onBrowseStore}
            className="btn-press mt-6 inline-flex h-11 items-center gap-2 rounded-2xl bg-[var(--sf-color-primary,var(--brand))] px-5 text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta active:scale-[0.98]"
          >
            تصفح المتجر
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </StorefrontThemeRoot>
  );
}

function ProductStickyMobileCta({
  targetId,
  priceLabel,
  onClick,
}: {
  targetId: string;
  priceLabel: string;
  onClick: () => void;
}) {
  const [formInView, setFormInView] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const target = document.getElementById(targetId);
    if (!target) return;
    const observer = new IntersectionObserver(
      entries => {
        setFormInView(entries.some(entry => entry.isIntersecting));
      },
      { threshold: 0.12 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  if (formInView) return null;

  return (
    <div
      data-testid="sticky-mobile-cta"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--sf-color-border,#E6E6E1)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_95%,transparent)] px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(18,30,25,0.08)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="shrink-0 text-right">
          <span className="block text-[10px] font-bold text-[var(--sf-color-text-muted,#63636B)]">
            السعر
          </span>
          <span className="block text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] [font-family:var(--sf-font-price,var(--font-sans))]">
            {priceLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onClick}
          className="btn-press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,var(--brand))] px-4 text-xs font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta active:scale-[0.98] sm:text-sm"
        >
          <Banknote className="size-4 shrink-0" />
          <span>اطلب الآن — الدفع عند الاستلام</span>
        </button>
      </div>
    </div>
  );
}

function DemoProductLanding({
  demoProduct,
}: {
  demoProduct: ShowcaseDemoProduct | null;
}) {
  const [, setLocation] = useLocation();
  const [imageIndex, setImageIndex] = useState(0);

  if (!demoProduct) {
    return <ProductNotAvailable onBrowseStore={() => setLocation("/store")} />;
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
          className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,var(--paper))] pb-16 text-[var(--sf-color-text,var(--ink))]"
        >
          <div className="bg-[var(--sf-color-primary-hover,var(--brand-strong))] px-4 py-2.5 text-center text-[11px] font-bold tracking-wide text-[var(--sf-color-primary-foreground,#FFFFFF)] sm:text-xs">
            معاينة تجريبية لواجهة المنتج · الدفع عند الاستلام متاح للمنتجات الحقيقية
          </div>
          <header className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E6E6E1)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_90%,transparent)] px-4 py-3 backdrop-blur-xl sm:px-6">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setLocation("/store")}
                className="inline-flex min-h-11 shrink-0 items-center"
              >
                <BrandLockup />
              </button>
              <button
                type="button"
                onClick={() => setLocation("/store")}
                className="btn-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-extrabold text-[var(--sf-color-text-muted,#63636B)] hover:border-[var(--sf-color-border,#E6E6E1)] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)] active:scale-[0.98]"
              >
                <ArrowRight className="size-4" />
                العودة للمتجر
              </button>
            </div>
          </header>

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
                <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-[-.02em] text-[var(--sf-color-text,var(--ink))] sm:text-4xl">
                  {demoProduct.title}
                </h1>

                <div className="mt-4 flex items-end gap-3">
                  <p className="text-3xl font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] [font-family:var(--sf-font-price,var(--font-sans))]">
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

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950">
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  تجريبي — للمعاينة فقط
                </div>

                <div className="mt-6 grid grid-cols-3 gap-2">
                  {[
                    { icon: Banknote, label: "الدفع عند الاستلام" },
                    { icon: Truck, label: "توصيل لـ 58 ولاية" },
                    { icon: RotateCcw, label: "ضمان الاسترجاع" },
                  ].map(item => (
                    <div
                      key={item.label}
                      className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] px-2 py-3 text-center"
                    >
                      <item.icon className="size-5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                      <span className="text-[11px] font-extrabold leading-4 text-[var(--sf-color-text,#18181B)]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-7 space-y-4">
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] text-sm font-extrabold text-[var(--sf-color-text-muted,#63636B)] opacity-70"
                  >
                    <ShoppingCart className="size-4" />
                    إضافة إلى السلة (غير متاحة للمنتج التجريبي)
                  </button>

                  <section
                    aria-label="معاينة نموذج الطلب"
                    className="overflow-hidden rounded-[22px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] opacity-80"
                  >
                    <div className="border-b border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] p-5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-color-text,#18181B)] px-2.5 py-1 text-[10px] font-extrabold text-white">
                        معاينة نموذج الدفع عند الاستلام
                      </span>
                      <h2 className="mt-2 text-lg font-extrabold text-[var(--sf-color-text,var(--ink))]">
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
                        className="mt-2 flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,var(--brand))] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] opacity-50"
                      >
                        <Banknote className="size-4" />
                        تأكيد الطلب والدفع عند الاستلام (معاينة فقط)
                      </button>
                    </fieldset>
                  </section>
                </div>
              </div>
            </section>

            {demoProduct.description && (
              <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
                <div className="rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 sm:p-7">
                  <h2 className="text-base font-extrabold text-[var(--sf-color-text,var(--ink))]">
                    عن المنتج
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-[var(--sf-color-text-muted,#63636B)]">
                    {demoProduct.description}
                  </p>
                </div>
              </section>
            )}
          </main>

          <footer className="border-t border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]">
            <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-8 text-center sm:px-6">
              <BrandLockup />
              <StoreContactDetails
                className="text-center"
                labelClassName="text-[var(--sf-color-text-muted,#63636B)]"
                valueClassName="text-[var(--sf-color-text-muted,#63636B)]"
              />
              <StoreLegalLinks
                className="justify-center"
                linkClassName="text-xs font-extrabold text-[var(--sf-color-text-muted,#63636B)] hover:text-[var(--sf-color-primary,var(--brand))]"
              />
            </div>
          </footer>
        </div>
      </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}

function LiveProductLanding({ rawId }: { rawId: string | undefined }) {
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
  // Same pieces without the offer → the struck-through price + the saving.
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
  if (productQuery.isLoading)
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,var(--paper))]">
          <Loader2 className="size-8 animate-spin text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
        </div>
      </StorefrontThemeRoot>
    );
  if (!product)
    return <ProductNotAvailable onBrowseStore={() => setLocation("/store")} />;
  return (
    <StorePublicSettingsProvider>
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="min-h-screen overflow-x-clip bg-[var(--sf-color-background,var(--paper))] pb-28 text-[var(--sf-color-text,var(--ink))] lg:pb-16"
      >
      <div className="bg-[var(--sf-color-primary-hover,var(--brand-strong))] px-4 py-2.5 text-center text-[11px] font-bold tracking-wide text-[var(--sf-color-primary-foreground,#FFFFFF)] sm:text-xs">
        {isDigital
          ? "منتج رقمي · رابط تنزيل آمن بعد تأكيد الدفع"
          : "الدفع عند الاستلام · أكمل بياناتك لتأكيد الطلب"}
      </div>
      <header className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E6E6E1)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_90%,transparent)] px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <button
            onClick={() => setLocation("/store")}
            className="inline-flex min-h-11 shrink-0 items-center"
          >
            <BrandLockup />
          </button>
          <button
            onClick={() => setLocation("/store")}
            className="btn-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-extrabold text-[var(--sf-color-text-muted,#5B6660)] hover:border-[var(--sf-color-border,#E6E6E1)] hover:bg-[var(--sf-color-surface-muted,#F1EFE8)] active:scale-[0.98]"
          >
            <ArrowRight className="size-4" />
            العودة للمتجر
          </button>
        </div>
      </header>
      <main>
        <section className="relative isolate overflow-hidden">
          <div className="sf-product-ambient absolute inset-0 -z-10 bg-[radial-gradient(circle_at_88%_8%,rgba(11,91,67,.06),transparent_30%),radial-gradient(circle_at_6%_78%,rgba(222,124,42,.06),transparent_28%)]" />
          <div className="mx-auto grid max-w-7xl gap-7 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(360px,.98fr)] lg:gap-12">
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
                    <span className="rounded-full bg-[var(--sf-color-primary,#B45309)] px-3 py-1 text-xs font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-sm">
                      خصم {discount}%
                    </span>
                  ) : undefined
                }
              />
            </div>
            <div className="min-w-0 lg:pt-1">
              {(product.collectionName || product.productType) && (
                <p className="text-xs font-extrabold tracking-[.1em] text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
                  {product.collectionName || product.productType}
                </p>
              )}
              <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-[-.03em] text-[var(--sf-color-text,var(--ink))] sm:text-4xl">
                {product.title}
              </h1>
              <div className="mt-5 flex items-end gap-3">
                <p className="text-3xl font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] [font-family:var(--sf-font-price,var(--font-sans))]">
                  {formatPrice(purchasePrice, product.currency)}
                </p>
                {compareAtPrice && Number(compareAtPrice) > Number(price) && (
                  <p className="pb-1 text-base font-bold text-[var(--sf-color-text-muted,#576B66)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(
                      selectedOffer ? price : compareAtPrice,
                      product.currency
                    )}
                  </p>
                )}
              </div>
              <div
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-extrabold ${available ? "bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" : "bg-[var(--sf-color-surface-muted,#F1EFE9)] text-[var(--sf-color-text-muted,#576B66)]"}`}
              >
                <span
                  className={`size-1.5 rounded-full ${available ? "bg-[#1FA36B]" : "bg-[var(--sf-color-border,#AEB7B1)]"}`}
                />
                {available ? "متوفر — اطلبه الآن" : "غير متوفر حاليًا"}
              </div>
              {(() => {
                const remaining = selectedVariant
                  ? selectedVariant.stock
                  : product.inventory;
                const threshold = selectedVariant
                  ? selectedVariant.showStockThreshold
                  : product.showStockThreshold;
                const shouldShow =
                  remaining > 0 &&
                  threshold > 0 &&
                  remaining <= threshold;
                if (!shouldShow) return null;
                return (
                  <p className="mt-2 text-xs font-bold text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
                    الكمية المتبقية: {remaining}
                  </p>
                );
              })()}
              <div className="mt-6 grid grid-cols-3 gap-2">
                {(isDigital
                  ? [
                      { icon: Download, label: "تسليم رقمي آمن" },
                      { icon: ShieldCheck, label: "دفع مؤكد من المتجر" },
                      { icon: PhoneCall, label: "دعم بعد الشراء" },
                    ]
                  : [
                      { icon: Banknote, label: "الدفع عند الاستلام" },
                      { icon: Truck, label: "توصيل لـ 58 ولاية" },
                      { icon: RotateCcw, label: "ضمان الاسترجاع" },
                    ]
                ).map(item => (
                  <div
                    key={item.label}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E8E6DD)] bg-[var(--sf-color-surface,#FFFFFF)] px-2 py-3 text-center shadow-soft"
                  >
                    <item.icon className="size-5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                    <span className="text-[11px] font-extrabold leading-4 text-[var(--sf-color-text,#3D4742)]">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
              {available && purchasePrice && (
                <button
                  type="button"
                  onClick={handleOrderNowClick}
                  className="btn-press animate-cta-pulse mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,var(--brand))] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] active:scale-[0.98] lg:hidden"
                >
                  <Banknote className="size-4" />
                  اطلب الآن — الدفع عند الاستلام
                </button>
              )}
              {availableVariants.length > 0 && (
                <div className="mt-7">
                  <p className="text-sm font-extrabold text-[var(--sf-color-text,#2E3833)]">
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
                        className={`btn-press inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-xs font-extrabold active:scale-[0.98] ${selectedVariant?.id === variant.id ? "border-[var(--sf-color-primary,var(--brand))] bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" : "border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text-muted,#5B6660)] hover:border-[var(--sf-color-border,#B9CFC3)]"}`}
                      >
                        {[variant.color, variant.size]
                          .filter(Boolean)
                          .join(" · ") || "الخيار الأساسي"}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-8">
                {" "}
                {available && purchasePrice ? (
                  <>
                    {!isDigital && (
                      <button
                        type="button"
                        onClick={addSelectedToCart}
                        className="btn-press mb-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--sf-color-border,#C9DCCF)] bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] hover:bg-[var(--sf-color-border,#DFEEE5)] active:scale-[0.98]"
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
                      />
                    )}
                  </>
                ) : (
                  <div className="rounded-2xl bg-[var(--sf-color-surface-muted,#F1EFE9)] p-5 text-sm font-bold text-[var(--sf-color-text-muted,#576B66)]">
                    هذا المنتج غير متاح للطلب حاليًا.
                  </div>
                )}
              </div>
              <div className="mt-8 grid gap-3 border-t border-[var(--sf-color-border,#E9E7DE)] pt-6 sm:grid-cols-2">
                <div className="flex gap-3 rounded-2xl bg-[var(--sf-color-surface-muted,#F4F3EC)] p-3 text-xs leading-5 text-[var(--sf-color-text-muted,#66716B)]">
                  <ShieldCheck className="size-4 shrink-0 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                  السعر والتوفر مرتبطان بكتالوج المتجر.
                </div>
                <div className="flex gap-3 rounded-2xl bg-[var(--sf-color-surface-muted,#F4F3EC)] p-3 text-xs leading-5 text-[var(--sf-color-text-muted,#66716B)]">
                  {isDigital ? (
                    <>
                      <Download className="size-4 shrink-0 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                      لا يحتاج المنتج الرقمي إلى عنوان أو معلومات توصيل.
                    </>
                  ) : (
                    <>
                      <Truck className="size-4 shrink-0 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                      سيتم تأكيد التوصيل عبر رقم الهاتف المسجل.
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {product.description && (
          <section className="mx-auto max-w-7xl px-4 pb-2 sm:px-6">
            <div className="rounded-[24px] border border-[var(--sf-color-border,#E9E7DE)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 shadow-soft sm:p-7">
              <h2 className="text-base font-extrabold text-[var(--sf-color-text,var(--ink))]">
                عن المنتج
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-[var(--sf-color-text-muted,#66716B)]">
                {product.description}
              </p>
            </div>
          </section>
        )}

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-extrabold tracking-[.12em] text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
              لماذا تطلب من عبدو ستور؟
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-.03em] text-[var(--sf-color-text,var(--ink))]">
              اطلب وأنت مرتاح
            </h2>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(isDigital
              ? [
                  {
                    icon: Download,
                    title: "تسليم رقمي آمن",
                    text: "رابط تنزيل مؤقت ومشفر يُرسل بعد تأكيد الدفع من المتجر.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "طلب موثّق",
                    text: "كل طلب يُسجل برقم تتبع ويُراجع من فريق المتجر قبل التفعيل.",
                  },
                  {
                    icon: PhoneCall,
                    title: "دعم بعد الشراء",
                    text: "فريقنا متاح للإجابة عن استفساراتك حول الملف والتنزيل.",
                  },
                  {
                    icon: RotateCcw,
                    title: "مراجعة عادلة",
                    text: "إن واجهت مشكلة في الملف، تواصل معنا وسنعالج الأمر معك.",
                  },
                ]
              : [
                  {
                    icon: Banknote,
                    title: "الدفع عند الاستلام",
                    text: "لا تحتاج بطاقة بنكية — افحص طلبك وادفع نقدًا عند التسليم.",
                  },
                  {
                    icon: Truck,
                    title: "توصيل لـ 58 ولاية",
                    text: "نوصل لجميع ولايات الوطن، مع تأكيد هاتفي قبل إرسال الطلب.",
                  },
                  {
                    icon: RotateCcw,
                    title: "ضمان الاسترجاع",
                    text: "إن وصلك منتج مخالف للوصف، تواصل معنا ونضمن حقك.",
                  },
                  {
                    icon: PhoneCall,
                    title: "تأكيد ومتابعة",
                    text: "نتصل بك لتأكيد الطلب ونبقيك على اطلاع حتى التسليم.",
                  },
                ]
            ).map(item => (
              <div
                key={item.title}
                className="rounded-[22px] border border-[var(--sf-color-border,#E9E7DE)] bg-[var(--sf-color-surface,#FFFFFF)] p-4 shadow-soft sm:p-5"
              >
                <div className="grid size-10 place-items-center rounded-xl bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]">
                  <item.icon className="size-5" />
                </div>
                <p className="mt-3 text-sm font-extrabold text-[var(--sf-color-text,var(--ink))]">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs leading-6 text-[var(--sf-color-text-muted,#66716B)]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <TestimonialsSection isDigital={isDigital} />
      <FaqSection isDigital={isDigital} />
      <footer className="border-t border-[var(--sf-color-border,#E7E5DC)] bg-[var(--sf-color-surface,#FFFFFF)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-8 text-center sm:px-6">
          <BrandLockup />
          <p className="max-w-md text-xs leading-6 text-[var(--sf-color-text-muted,#79837D)]">
            متجر عربي مستقل — الدفع عند الاستلام، وتوصيل لكل ولايات الوطن.
          </p>
          <StoreContactDetails
            className="text-center"
            labelClassName="text-[var(--sf-color-text-muted,#576B66)]"
            valueClassName="text-[var(--sf-color-text-muted,#576B66)]"
          />
          <StoreLegalLinks
            className="justify-center"
            linkClassName="text-xs font-extrabold text-[var(--sf-color-text-muted,#576B66)] hover:text-[var(--sf-color-primary,var(--brand))]"
          />
          <p className="text-[11px] font-medium text-[var(--sf-color-text-muted,#576B66)]">
            © {new Date().getFullYear()} عبدو ستور. جميع الحقوق محفوظة.
          </p>
        </div>
      </footer>
      <ContentGuard productId={product.id} />
      {available && purchasePrice && !isDigital && (
        <ProductStickyMobileCta
          targetId="product-order-form"
          priceLabel={formatPrice(purchasePrice, product.currency)}
          onClick={handleOrderNowClick}
        />
      )}
      <ContactBar productId={product.id} surface="product" />
      <MessageOrderWidget productId={product.id} />
      <SharkCodExitPopup
        ref={exitPopupRef}
        productId={product.id}
        onApplyDiscount={setSharkDiscount}
      />
      {showUpsellPopup && (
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
      )}
      <FloatingChatbot audience="buyer" />
      </div>
    </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}

function TestimonialsSection({ isDigital }: { isDigital: boolean }) {
  const testimonials = isDigital
    ? [
        {
          name: "أمينة ب.",
          place: "الجزائر العاصمة",
          text: "وصلني رابط التنزيل بعد تأكيد الدفع مباشرة، والملف كامل كما في الوصف.",
          initial: "أ",
        },
        {
          name: "يوسف م.",
          place: "وهران",
          text: "تواصلوا معي قبل تفعيل الرابط للتأكد من بريدي. تعامل محترف وواضح.",
          initial: "ي",
        },
        {
          name: "خديجة س.",
          place: "قسنطينة",
          text: "أول تجربة شراء رقمي لي، والخطوات كانت بسيطة ومفهومة من أول مرة.",
          initial: "خ",
        },
      ]
    : [
        {
          name: "أمينة ب.",
          place: "الجزائر العاصمة",
          text: "وصلني الطلب خلال يومين، ودفعت نقدًا عند الاستلام كما هو مكتوب تمامًا.",
          initial: "أ",
        },
        {
          name: "يوسف م.",
          place: "وهران",
          text: "اتصلوا بي للتأكيد قبل الإرسال، والمنتج مطابق للوصف والصور.",
          initial: "ي",
        },
        {
          name: "خديجة س.",
          place: "قسنطينة",
          text: "أول مرة أطلب أونلاين بدون بطاقة بنكية. العملية بسيطة والتوصيل سريع.",
          initial: "خ",
        },
      ];
  return (
    <section className="border-y border-[var(--sf-color-border,#EDEBE3)] bg-[var(--sf-color-surface,#FFFFFF)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-extrabold tracking-[.12em] text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
            آراء حقيقية
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-[-.03em] text-[var(--sf-color-text,var(--ink))]">
            ماذا قال عملاؤنا؟
          </h2>
        </div>
        <div className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-3">
          {testimonials.map(item => (
            <figure
              key={item.name}
              className="relative rounded-[22px] border border-[var(--sf-color-border,#E9E7DE)] bg-[var(--sf-color-background,var(--paper))] p-5 shadow-soft"
            >
              <Quote className="absolute left-4 top-4 size-5 text-[#DDE7E0]" />
              <div className="flex gap-0.5 text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="size-3.5 fill-current" />
                ))}
              </div>
              <blockquote className="mt-3 text-sm leading-7 text-[var(--sf-color-text-muted,#4A554F)]">
                {item.text}
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-3 border-t border-[var(--sf-color-border,#EAE8E0)] pt-4">
                <span className="grid size-9 place-items-center rounded-full bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]">
                  {item.initial}
                </span>
                <span>
                  <span className="block text-sm font-extrabold text-[var(--sf-color-text,var(--ink))]">
                    {item.name}
                  </span>
                  <span className="block text-xs font-semibold text-[var(--sf-color-text-muted,#576B66)]">
                    {item.place}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function FaqSection({ isDigital }: { isDigital: boolean }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const faqs = isDigital
    ? [
        {
          q: "كيف أستلم المنتج الرقمي؟",
          a: "بعد تسجيل طلبك وتأكيد الدفع من المتجر، يُنشأ رابط تنزيل آمن ومؤقت ويُرسل إلى بريدك الإلكتروني المسجل في الطلب.",
        },
        {
          q: "متى يُفعّل رابط التنزيل؟",
          a: "يُفعّل الرابط بعد مراجعة طلبك وتأكيد الدفع من فريق المتجر، وعادة خلال ساعات قليلة في أوقات العمل.",
        },
        {
          q: "هل رابط التنزيل دائم؟",
          a: "الرابط مؤقت وله عدد مرات تنزيل محددة يضبطها صاحب المتجر حمايةً للمحتوى، لذا احفظ الملف بعد تنزيله.",
        },
        {
          q: "ماذا أفعل إذا واجهت مشكلة في الملف؟",
          a: "تواصل معنا عبر زر المحادثة أو رقم المتجر مع ذكر رقم طلبك، وسنعالج المشكلة معك مباشرة.",
        },
      ]
    : [
        {
          q: "كيف أدفع قيمة الطلب؟",
          a: "الدفع نقدًا عند الاستلام — تفحص طلبك أمام عامل التوصيل ثم تدفع. لا نطلب أي بطاقة بنكية أو دفعًا مسبقًا.",
        },
        {
          q: "كم تستغرق مدة التوصيل؟",
          a: "عادة من 24 إلى 72 ساعة حسب ولايتك وطريقة التوصيل (للمنزل أو للمكتب). نؤكد الطلب هاتفيًا قبل الإرسال.",
        },
        {
          q: "هل يمكنني إرجاع المنتج؟",
          a: "نعم — إن وصلك منتج مخالف للوصف أو به عيب، تواصل معنا مع رقم الطلب ونضمن حقك في الاسترجاع وفق سياسة المتجر.",
        },
        {
          q: "هل تؤكدون الطلب قبل إرساله؟",
          a: "نعم، يتصل بك فريقنا على الرقم الذي سجلته في النموذج لتأكيد الطلب والعنوان، لذا تأكد من كتابة رقم صحيح.",
        },
        {
          q: "ما الفرق بين التوصيل للمنزل وللمكتب؟",
          a: "التوصيل للمنزل يصلك حتى عنوانك، بينما التوصيل للمكتب يكون عادة أسرع وأرخص — تستلم طلبك من أقرب مكتب لشركة التوصيل في ولايتك.",
        },
      ];
  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <p className="text-xs font-extrabold tracking-[.12em] text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
          كل ما تحتاج معرفته
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-[-.03em] text-[var(--sf-color-text,var(--ink))]">
          أسئلة شائعة قبل الطلب
        </h2>
      </div>
      <div className="mt-8 space-y-2.5">
        {faqs.map((item, index) => {
          const open = openIndex === index;
          return (
            <div
              key={item.q}
              className={`overflow-hidden rounded-2xl border transition duration-200 ${open ? "border-[var(--sf-color-border,#CBDFD3)] bg-[var(--sf-color-surface,#FFFFFF)] shadow-soft" : "border-[var(--sf-color-border,#E9E7DE)] bg-[var(--sf-color-surface,#FFFFFF)]"}`}
            >
              <button
                type="button"
                id={`faq-button-${index}`}
                onClick={() => setOpenIndex(open ? null : index)}
                aria-expanded={open}
                aria-controls={`faq-panel-${index}`}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-right"
              >
                <span className="text-sm font-extrabold text-[var(--sf-color-text,var(--ink))]">
                  {item.q}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                />
              </button>
              <div
                id={`faq-panel-${index}`}
                role="region"
                aria-labelledby={`faq-button-${index}`}
                hidden={!open}
              >
                <p className="animate-fade-up border-t border-[var(--sf-color-border,#EFEDE6)] px-5 py-4 text-sm leading-7 text-[var(--sf-color-text-muted,#66716B)]">
                  {item.a}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold text-[var(--sf-color-text-muted,#79837D)]">
        <span className="inline-flex items-center gap-1.5">
          <Banknote className="size-4 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
          الدفع عند الاستلام
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Truck className="size-4 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
          توصيل لـ 58 ولاية
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
          ضمان الاسترجاع
        </span>
      </div>
    </section>
  );
}
