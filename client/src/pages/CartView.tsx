import { StoreFooter } from "@/components/StoreFooter";
import { StoreHeader } from "@/components/StoreHeader";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { StorefrontThemeRoot } from "@/components/StorefrontThemeRoot";
import { useCart } from "@/contexts/CartContext";
import { formatPrice } from "@/storefront/format";
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  Banknote,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useLocation } from "wouter";

export default function CartView() {
  const [, setLocation] = useLocation();
  const {
    items,
    itemCount,
    subtotal,
    // Defaults keep partial test mocks working; the real provider always
    // supplies these (no bundles → total = subtotal).
    bundleDiscount = 0,
    total = subtotal,
    bundles = [],
    incompleteBundles = [],
    removeBundle,
    updateQuantity,
    removeItem,
  } = useCart();
  return (
    <StorefrontThemeRoot>
      <div dir="rtl" className="min-h-screen bg-[var(--sf-color-background,var(--paper))] text-[var(--sf-color-text,var(--ink))]">
        <StoreHeader />
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold tracking-[.12em] text-[var(--sf-color-primary-ink,var(--sf-color-accent,#B45309))]">
                سلة المشتريات
              </p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-[-.03em] text-[var(--sf-color-text,var(--ink))]">
                مشترياتك المختارة
              </h1>
            </div>
            <button
              onClick={() => setLocation("/store")}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
            >
              <ArrowRight className="size-4" />
              متابعة التسوق
            </button>
          </div>
          {items.length ? (
            <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_350px]">
              <section className="overflow-hidden rounded-[26px] border border-[var(--sf-color-border,#E9E7DE)] bg-[var(--sf-color-surface,#FFFFFF)] shadow-soft">
                {items.map((item, index) => (
                  <div
                    key={item.lineId}
                    className={`flex gap-4 p-4 sm:gap-5 sm:p-5 ${index ? "border-t border-[var(--sf-color-border,#EFEDE6)]" : ""}`}
                  >
                    <div className="size-22 shrink-0 overflow-hidden rounded-2xl bg-[var(--sf-color-surface-muted,#F2F1EA)]">
                      {item.imageUrl ? (
                        <ResponsiveImage
                          src={item.imageUrl}
                          alt={item.title}
                          sizes="88px"
                          width={176}
                          height={176}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="grid size-full place-items-center text-[var(--sf-color-text-muted,#9DB4A9)]">
                          <ShoppingBag className="size-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-[var(--sf-color-text,var(--ink))]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] [font-family:var(--sf-font-price,var(--font-sans))]">
                        {formatPrice(item.price)}
                      </p>
                      <div className="mt-4 flex items-center justify-between gap-4">
                        <div className="flex items-center rounded-xl border border-[var(--sf-color-border,#E5E3DA)] bg-[var(--sf-color-surface-muted,#FAF9F5)]">
                          <button
                            onClick={() =>
                              updateQuantity(item.lineId, item.quantity - 1)
                            }
                            className="grid size-11 place-items-center text-[var(--sf-color-text-muted,#66716B)] transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
                            aria-label={`تقليل كمية ${item.title}`}
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-extrabold text-[var(--sf-color-text,#2E3833)]">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.lineId, item.quantity + 1)
                            }
                            className="grid size-11 place-items-center text-[var(--sf-color-text-muted,#66716B)] transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
                            aria-label={`زيادة كمية ${item.title}`}
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.lineId)}
                          className="grid size-11 place-items-center rounded-lg text-[var(--sf-color-text-muted,#576B66)] transition hover:bg-[#FCE8E4] hover:text-[#C0492F]"
                          aria-label={`حذف ${item.title}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </section>
              <aside className="h-fit rounded-[26px] border border-[var(--sf-color-border,#DDE8E1)] bg-[var(--sf-color-surface-muted,var(--brand-soft))] p-5 sm:p-6">
                <h2 className="text-lg font-extrabold text-[var(--sf-color-text,var(--ink))]">
                  ملخص السلة
                </h2>
                <div className="mt-6 flex justify-between border-b border-[var(--sf-color-border,#D3E2D9)] pb-4 text-sm font-semibold text-[var(--sf-color-text-muted,#55605A)]">
                  <span>المنتجات ({itemCount})</span>
                  <span className="[font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(String(subtotal))}
                  </span>
                </div>
                {bundles.length ? (
                  <div className="mt-3 space-y-2">
                    {bundles.map(bundle => (
                      <div
                        key={bundle.offerId}
                        className="flex items-center justify-between gap-2 text-sm font-bold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand-strong)))]"
                      >
                        <span className="flex items-center gap-1.5">
                          <BadgePercent className="size-3.5" />
                          خصم الباقة «{bundle.name}»
                          {bundle.times > 1 ? ` × ${bundle.times}` : ""}
                        </span>
                        <span className="flex items-center gap-2">
                          −<span className="[font-family:var(--sf-font-price,var(--font-sans))]">{formatPrice(String(bundle.unitAmount * bundle.times))}</span>
                          <button
                            type="button"
                            onClick={() => removeBundle(bundle.offerId)}
                            className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-bold text-[#b03a2e]"
                            title="إزالة خصم الباقة"
                          >
                            إزالة
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {incompleteBundles.length ? (
                  <p className="mt-3 rounded-xl bg-[#FDF1DC] p-3 text-[11.5px] font-bold leading-6 text-[#B45309]">
                    باقة غير مكتملة: كميات منتجاتها في السلة أقل من المطلوب. أعد
                    إضافة الباقة أو أصلح الكميات — الطلب لن يُقبل إلا بعد ذلك.
                  </p>
                ) : null}
                <div className="mt-4 flex justify-between text-base font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand-strong)))]">
                  <span>المجموع</span>
                  <span className="[font-family:var(--sf-font-price,var(--font-sans))]">
                    {formatPrice(String(total))}
                  </span>
                </div>
                <button
                  onClick={() => setLocation("/store/checkout")}
                  className="btn-press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--sf-color-primary,var(--brand))] text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta"
                >
                  مراجعة الطلب
                  <ArrowLeft className="size-4" />
                </button>
                <p className="mt-4 flex gap-2 text-xs leading-5 text-[var(--sf-color-text-muted,#66716B)]">
                  <Banknote className="mt-0.5 size-4 shrink-0 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
                  الدفع عند الاستلام — لا تدفع شيئًا الآن، فقط أكمل بياناتك في
                  الخطوة التالية.
                </p>
              </aside>
            </div>
          ) : (
            <section className="mt-8 grid min-h-80 place-items-center rounded-[28px] border border-dashed border-[var(--sf-color-border,#D8D5C9)] bg-[var(--sf-color-surface,#FFFFFF)] p-8 text-center">
              <div className="animate-fade-up">
                <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]">
                  <ShoppingCart className="size-7" />
                </div>
                <h2 className="mt-5 text-xl font-extrabold text-[var(--sf-color-text,var(--ink))]">
                  سلتك فارغة
                </h2>
                <p className="mt-2 text-sm leading-7 text-[var(--sf-color-text-muted,#79837D)]">
                  ابدأ بتصفح المنتجات وأضف ما يناسبك — الدفع عند الاستلام.
                </p>
                <button
                  onClick={() => setLocation("/store")}
                  className="btn-press mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--sf-color-primary,var(--brand))] px-5 text-sm font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta"
                >
                  اكتشف المنتجات
                  <ArrowLeft className="size-4" />
                </button>
              </div>
            </section>
          )}
        </main>
        <StoreFooter />
      </div>
    </StorefrontThemeRoot>
  );
}
