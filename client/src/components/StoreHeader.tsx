import { BrandLockup } from "@/components/BrandLockup";
import { useCart } from "@/contexts/CartContext";
import { ArrowLeft, Search, ShoppingCart, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export function StoreHeader({
  search,
  onSearch,
}: {
  search?: string;
  onSearch?: (value: string) => void;
}) {
  const [, setLocation] = useLocation();
  const { itemCount } = useCart();
  return (
    <>
      <div className="bg-[var(--sf-color-primary-hover,var(--brand-strong))] px-4 py-2.5 text-center text-[11px] font-bold tracking-wide text-[var(--sf-color-primary-foreground,#FFFFFF)] sm:text-xs">
        الدفع عند الاستلام · توصيل سريع لكل ولايات الوطن
      </div>
      <header className="sticky top-0 z-40 border-b border-[var(--sf-color-border,#EAE8E0)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_86%,transparent)] px-4 py-3.5 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <button
            onClick={() => setLocation("/store")}
            className="inline-flex min-h-11 shrink-0 items-center"
            aria-label="الصفحة الرئيسية للمتجر"
          >
            <BrandLockup />
          </button>
          <nav className="hidden items-center gap-6 text-sm font-extrabold text-[var(--sf-color-text-muted,#55605A)] lg:flex">
            <button
              onClick={() => setLocation("/store")}
              className="transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
            >
              الرئيسية
            </button>
            <button
              onClick={() =>
                document
                  .getElementById("products")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
            >
              المنتجات
            </button>
            <button
              onClick={() =>
                document
                  .getElementById("categories")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="transition hover:text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
            >
              التصنيفات
            </button>
          </nav>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {onSearch && (
              <label className="hidden w-[min(26vw,280px)] items-center gap-2 rounded-2xl border border-[var(--sf-color-border,#E5E3DA)] bg-[var(--sf-color-surface-muted,#F7F6F1)] px-3 py-2.5 text-[var(--sf-color-text-muted,#576B66)] transition focus-within:border-[var(--sf-color-primary,var(--brand))] focus-within:bg-[var(--sf-color-surface,#FFFFFF)] focus-within:ring-4 focus-within:ring-[var(--sf-color-primary,var(--brand))]/8 md:flex">
                <Search className="size-4 shrink-0" />
                <input
                  value={search}
                  onChange={event => onSearch(event.target.value)}
                  placeholder="ابحث في المنتجات"
                  className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[var(--sf-color-text,#2E3833)] outline-none placeholder:text-[var(--sf-color-text-muted,#576B66)]"
                />
              </label>
            )}
            <button
              onClick={() =>
                toast.info("حسابات العملاء ستظهر هنا عند تفعيل نظام الحسابات.")
              }
              className="hidden size-11 place-items-center rounded-xl text-[var(--sf-color-text-muted,#66716B)] transition hover:bg-[var(--sf-color-surface-muted,#F1EFE8)] sm:grid"
              aria-label="حساب العميل"
            >
              <UserRound className="size-[19px]" />
            </button>
            <button
              onClick={() => setLocation("/store/cart")}
              className="btn-press relative grid size-11 place-items-center rounded-xl border border-[var(--sf-color-border,#D9E5DD)] bg-[var(--sf-color-surface-muted,var(--brand-soft))] text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))] hover:-translate-y-0.5 hover:brightness-95"
              aria-label="سلة المشتريات"
            >
              <ShoppingCart className="size-[19px]" />
              {itemCount > 0 && (
                <span className="absolute -left-1.5 -top-1.5 grid min-w-5 h-5 place-items-center rounded-full bg-[var(--sf-color-primary,var(--brand))] px-1 text-[10px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                  {itemCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setLocation("/dashboard")}
              className="hidden min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-[var(--sf-color-text-muted,#66716B)] transition hover:bg-[var(--sf-color-surface-muted,#F1EFE8)] xl:inline-flex"
            >
              إدارة المتجر
              <ArrowLeft className="size-3.5" />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
