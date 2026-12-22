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
      <div className="bg-[var(--brand-strong)] px-4 py-2.5 text-center text-[11px] font-bold tracking-wide text-white sm:text-xs">
        الدفع عند الاستلام · توصيل سريع لكل ولايات الوطن
      </div>
      <header className="sticky top-0 z-40 border-b border-[#EAE8E0] bg-[color-mix(in_oklab,white_86%,transparent)] px-4 py-3.5 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <button
            onClick={() => setLocation("/store")}
            className="shrink-0"
            aria-label="الصفحة الرئيسية للمتجر"
          >
            <BrandLockup />
          </button>
          <nav className="hidden items-center gap-6 text-sm font-extrabold text-[#55605A] lg:flex">
            <button
              onClick={() => setLocation("/store")}
              className="transition hover:text-[var(--brand)]"
            >
              الرئيسية
            </button>
            <button
              onClick={() =>
                document
                  .getElementById("products")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="transition hover:text-[var(--brand)]"
            >
              المنتجات
            </button>
            <button
              onClick={() =>
                document
                  .getElementById("categories")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="transition hover:text-[var(--brand)]"
            >
              التصنيفات
            </button>
          </nav>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {onSearch && (
              <label className="hidden w-[min(26vw,280px)] items-center gap-2 rounded-2xl border border-[#E5E3DA] bg-[#F7F6F1] px-3 py-2.5 text-[#8A938D] transition focus-within:border-[var(--brand)] focus-within:bg-white focus-within:ring-4 focus-within:ring-[var(--brand)]/8 md:flex">
                <Search className="size-4 shrink-0" />
                <input
                  value={search}
                  onChange={event => onSearch(event.target.value)}
                  placeholder="ابحث في المنتجات"
                  className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#2E3833] outline-none placeholder:text-[#A7AFA9]"
                />
              </label>
            )}
            <button
              onClick={() =>
                toast.info("حسابات العملاء ستظهر هنا عند تفعيل نظام الحسابات.")
              }
              className="hidden grid size-10 place-items-center rounded-xl text-[#66716B] transition hover:bg-[#F1EFE8] sm:grid"
              aria-label="حساب العميل"
            >
              <UserRound className="size-[19px]" />
            </button>
            <button
              onClick={() => setLocation("/store/cart")}
              className="btn-press relative grid size-10 place-items-center rounded-xl border border-[#D9E5DD] bg-[var(--brand-soft)] text-[var(--brand)] hover:-translate-y-0.5 hover:bg-[#E1EEE6]"
              aria-label="سلة المشتريات"
            >
              <ShoppingCart className="size-[19px]" />
              {itemCount > 0 && (
                <span className="absolute -left-1.5 -top-1.5 grid min-w-5 h-5 place-items-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-extrabold text-white">
                  {itemCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setLocation("/dashboard")}
              className="hidden items-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold text-[#66716B] transition hover:bg-[#F1EFE8] xl:inline-flex"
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
