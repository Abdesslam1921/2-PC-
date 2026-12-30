import { useEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import {
  formatLuxuryMoney,
  resolveLuxuryPrice,
  type LuxuryProduct,
} from "./types";

export function LuxuryMinimalProductCard({
  product,
  onOpen,
  onAdd,
  sizes = "(max-width: 768px) 50vw, 33vw",
}: {
  product: LuxuryProduct;
  onOpen: (product: LuxuryProduct) => void;
  onAdd: (product: LuxuryProduct) => boolean;
  sizes?: string;
}) {
  const { price, compareAtPrice, discount } = resolveLuxuryPrice(product);
  const cover = product.images[0];
  const [added, setAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleAdd = () => {
    const ok = onAdd(product);
    if (!ok) return;
    setAdded(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] transition-colors duration-200 hover:border-[var(--sf-color-text-muted,#5C5852)]/50">
      <button
        type="button"
        onClick={() => onOpen(product)}
        className="relative block aspect-square w-full shrink-0 overflow-hidden bg-[var(--sf-color-surface-muted,#F2F0EB)] p-3 transition-transform active:scale-[0.99] sm:p-5"
      >
        {cover?.url ? (
          <ResponsiveImage
            src={cover.url}
            alt={cover.altText ?? product.title}
            sizes={sizes}
            loading="lazy"
            className="size-full object-contain transition-transform duration-500 ease-out md:group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center text-[var(--sf-color-text-muted,#5C5852)]">
            <ShoppingBag className="size-8 opacity-35" strokeWidth={1.4} />
          </div>
        )}
        {discount ? (
          <span
            dir="ltr"
            className="absolute right-2.5 top-2.5 rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-accent,#7A5C38)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--sf-color-primary-foreground,#FFFFFF)]"
          >
            -{discount}%
          </span>
        ) : null}
        {product.isDemo ? (
          <span className="absolute left-2.5 top-2.5 rounded-[var(--sf-radius-lg,2px)] bg-[var(--sf-color-surface-raised,#111111)]/85 px-2 py-0.5 text-[10px] font-medium text-[var(--sf-color-text-inverted,#FFFFFF)]">
            تجريبي
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="block w-full text-right"
        >
          <h3 className="line-clamp-2 min-h-[2.5rem] text-[13px] font-medium leading-[1.55] text-[var(--sf-color-text,#111111)] transition-colors group-hover:text-[var(--sf-color-accent,#7A5C38)] sm:text-[14px]">
            {product.title}
          </h3>
        </button>

        <div className="mt-auto flex flex-col gap-2.5 pt-1">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[14px] font-semibold text-[var(--sf-color-text,#111111)] [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[15px]">
              {formatLuxuryMoney(price, product.currency)}
            </span>
            {discount && compareAtPrice ? (
              <span className="text-[12px] text-[var(--sf-color-text-muted,#5C5852)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                {formatLuxuryMoney(compareAtPrice, product.currency)}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            data-added={added ? "true" : "false"}
            aria-label={added ? "تمت الإضافة إلى السلة" : "أضف إلى السلة"}
            className={`btn-press inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[var(--sf-radius-lg,2px)] border px-3 text-[12px] font-medium transition active:scale-[0.98] sm:text-[12.5px] ${
              added
                ? "border-[var(--sf-color-primary,#111111)] bg-[var(--sf-color-primary,#111111)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                : "border-[var(--sf-color-border,#E5E1D8)] bg-transparent text-[var(--sf-color-text,#111111)] hover:border-[var(--sf-color-primary,#111111)] hover:bg-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
            }`}
          >
            {added ? (
              <>
                <Check className="size-3.5" strokeWidth={1.8} />
                <span>تمت الإضافة</span>
              </>
            ) : (
              <>
                <ShoppingBag className="size-3.5" strokeWidth={1.6} />
                <span>أضف إلى السلة</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
