import { ArrowRight, BadgePercent, Loader2, ShieldCheck, Truck } from "lucide-react";
import { StorefrontThemeRoot } from "@/components/StorefrontThemeRoot";
import { StorePublicSettingsProvider } from "@/storefront/StorePublicSettingsContext";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { DirectCodOrderForm } from "@/components/DirectCodOrderForm";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";

const formatPrice = (value: number | string | null | undefined, currency = "DZD") =>
  value == null
    ? "—"
    : `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(Number(value))} ${currency === "EUR" ? "€" : currency === "USD" ? "$" : "دج"}`;

/**
 * Public bundle (pack) purchase page — the pack equivalent of a product page:
 * photo, contents, price and the COD order form. Reached from the storefront
 * packs section (/b/<slug>).
 */
export default function BundleLanding() {
  const [, params] = useRoute("/b/:slug");
  const slug = params?.slug ?? "";
  const query = trpc.offers.publicGet.useQuery(
    { slug },
    { enabled: Boolean(slug), retry: false }
  );
  const offer = query.data;

  if (query.isLoading) {
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,var(--paper,#FFFCF6))]">
          <Loader2 className="size-8 animate-spin text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
        </div>
      </StorefrontThemeRoot>
    );
  }

  if (query.isError || !offer) {
    return (
      <StorefrontThemeRoot>
        <div className="grid min-h-screen place-items-center bg-[var(--sf-color-background,var(--paper,#FFFCF6))] px-4 text-center">
          <div>
            <p className="text-lg font-extrabold text-[var(--sf-color-text,#2E3833)]">
              الباقة غير متوفرة حاليًا.
            </p>
            <button
              type="button"
              onClick={() => window.history.back()}
              className="mt-4 inline-flex min-h-11 items-center rounded-2xl border border-[var(--sf-color-border,#E5E3DA)] bg-[var(--sf-color-surface,#FFFFFF)] px-5 py-2.5 text-sm font-extrabold text-[var(--sf-color-text,#3F4A44)]"
            >
              رجوع
            </button>
          </div>
        </div>
      </StorefrontThemeRoot>
    );
  }

  const image =
    offer.imageUrl || offer.items[0]?.imageUrl || undefined;
  const { pricing } = offer;
  const currency = "DZD";

  return (
    <StorePublicSettingsProvider>
    <StorefrontThemeRoot>
      <div dir="rtl" className="min-h-screen bg-[var(--sf-color-background,var(--paper,#FFFCF6))] pb-16">
        <div className="mx-auto max-w-5xl px-4 pt-6">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--sf-color-text-muted,#5B6660)] transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
          >
            <ArrowRight className="size-4" />
            العودة للمتجر
          </button>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1.05fr_1fr]">
            <div className="overflow-hidden rounded-[28px] border border-[var(--sf-color-border,#E7E5DC)] bg-[var(--sf-color-surface,#FFFFFF)] shadow-soft">
              {image ? (
                <ResponsiveImage
                  src={image}
                  alt={offer.name}
                  sizes="(max-width: 1024px) 100vw, 600px"
                  loading="eager"
                  fetchPriority={LCP_FETCH_PRIORITY}
                  decoding="async"
                  className="h-64 w-full object-cover sm:h-80"
                />
              ) : (
                <div className="h-64 w-full bg-[var(--sf-color-surface-muted,var(--brand-soft,#E4F3EF))] sm:h-80" />
              )}
              <div className="space-y-3 p-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-color-accent-soft,var(--warm-soft))] px-3 py-1 text-[11px] font-extrabold text-[var(--sf-color-text,#B45309)]">
                  <BadgePercent className="size-3.5" />
                  باقة
                </span>
                <h1 className="text-2xl font-black text-[var(--sf-color-text,#2E3833)]">{offer.name}</h1>
                {pricing.freeDelivery ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-[11px] font-extrabold text-[#0B7A4B]">
                    <Truck className="size-3.5" />
                    توصيل مجاني على الباقة
                  </span>
                ) : null}

                <ul className="space-y-2 border-t border-[var(--sf-color-border,#EFEDE5)] pt-4">
                  {offer.items.map(item => (
                    <li
                      key={item.productId}
                      className="flex items-center gap-3 rounded-2xl border border-[var(--sf-color-border,#F1EFE7)] bg-[var(--sf-color-surface-muted,#FBFBF8)] p-2.5"
                    >
                      {item.imageUrl ? (
                        <ResponsiveImage
                          src={item.imageUrl}
                          alt={item.title}
                          sizes="56px"
                          width={112}
                          height={112}
                          loading="lazy"
                          className="size-14 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <span className="size-14 shrink-0 rounded-xl bg-[var(--sf-color-surface-muted,#F0EEE6)]" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold text-[var(--sf-color-text,#2E3833)]">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs font-bold text-[var(--sf-color-text-muted,#79837D)] [font-family:var(--sf-font-price,var(--font-sans))]">
                          {item.quantity} × {formatPrice(item.price, currency)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-end gap-3 border-t border-[var(--sf-color-border,#EFEDE5)] pt-4">
                  <span className="text-2xl font-black text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand-strong,#0B5D57)))] [font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(pricing.bundlePrice, currency)}
                  </span>
                  {pricing.originalTotal > pricing.bundlePrice ? (
                    <span className="pb-1 text-sm font-bold text-[var(--sf-color-text-muted,#576B66)] line-through decoration-2 [font-family:var(--sf-font-price,var(--font-sans))]">
                      {formatPrice(pricing.originalTotal, currency)}
                    </span>
                  ) : null}
                  {pricing.discountAmount > 0 ? (
                    <span className="mb-1 rounded-full bg-[var(--sf-color-accent-soft,var(--warm-soft))] px-2.5 py-1 text-[11px] font-extrabold text-[var(--sf-color-text,#B45309)] [font-family:var(--sf-font-price,var(--font-sans))]">
                      وفّر {formatPrice(pricing.discountAmount, currency)}
                    </span>
                  ) : null}
                </div>

                <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-color-text-muted,#79837D)]">
                  <ShieldCheck className="size-3.5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                  الدفع عند الاستلام — افحص طلبك قبل الدفع.
                </p>
              </div>
            </div>

            <div>
              <DirectCodOrderForm
                formId="bundle-order-form"
                productId={offer.items[0]?.productId ?? 0}
                productTitle={offer.name}
                price={String(pricing.bundlePrice)}
                productImageUrl={image}
                maxQuantity={10}
                bundle={{
                  offerId: offer.id,
                  freeDelivery: pricing.freeDelivery,
                  items: offer.items.map(item => ({
                    productId: item.productId,
                    quantity: item.quantity,
                  })),
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </StorefrontThemeRoot>
    </StorePublicSettingsProvider>
  );
}
