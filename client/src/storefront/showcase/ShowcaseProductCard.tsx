import { useEffect, useRef, useState } from "react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { RuneBagIcon, RuneCheckIcon } from "./runeIcons";
import {
  formatShowcaseMoney,
  resolveShowcasePrice,
  type ShowcaseProduct,
} from "./types";

export function ShowcaseProductCard({
  product,
  onOpen,
  onAdd,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  compact = false,
  showCart = true,
}: {
  product: ShowcaseProduct;
  onOpen: (product: ShowcaseProduct) => void;
  onAdd: (product: ShowcaseProduct) => boolean;
  sizes?: string;
  compact?: boolean;
  showCart?: boolean;
}) {
  const { price, compareAtPrice, discount } = resolveShowcasePrice(product);
  const cover = product.images[0];
  const secondary = product.images[1];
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

  const isProd2 = cover?.url?.includes("prod-2.webp");
  const coverPos = isProd2 ? "object-left" : "object-center";

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] transition hover:border-[var(--sf-color-primary,#0F5C54)]/45">
      <button
        type="button"
        onClick={() => onOpen(product)}
        className="relative block aspect-square w-full overflow-hidden bg-[var(--sf-color-surface-muted,#F2F2EE)] active:scale-[0.98] transition-transform"
      >
        {cover?.url ? (
          <>
            <ResponsiveImage
              src={cover.url}
              alt={cover.altText ?? product.title}
              sizes={sizes}
              loading="lazy"
              className={`size-full object-cover ${coverPos} transition duration-300 ${
                secondary?.url ? "md:group-hover:opacity-0" : "md:group-hover:scale-[1.03]"
              }`}
            />
            {secondary?.url ? (
              <ResponsiveImage
                src={secondary.url}
                alt={secondary.altText ?? product.title}
                sizes={sizes}
                loading="lazy"
                className="pointer-events-none absolute inset-0 hidden size-full object-cover opacity-0 transition-opacity duration-300 md:block md:group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <div className="grid size-full place-items-center text-[var(--sf-color-text-muted,#63636B)]">
            <RuneBagIcon className="size-7 opacity-35" />
          </div>
        )}
        {discount ? (
          <span
            dir="ltr"
            className="absolute right-2 top-2 rounded-md bg-[var(--sf-color-accent,#0F5C54)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)]"
          >
            -{discount}%
          </span>
        ) : null}
        {product.isDemo ? (
          <span className="absolute left-2 top-2 rounded-md bg-[var(--sf-color-surface-raised,#18181B)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sf-color-text-inverted,#FFFFFF)]">
            تجريبي
          </span>
        ) : null}
      </button>

      <div
        className={`flex flex-1 flex-col justify-between gap-2 ${
          compact ? "p-2.5" : "p-3"
        }`}
      >
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="block w-full text-right"
        >
          <h3
            className={`line-clamp-2 font-semibold leading-5 text-[var(--sf-color-text,#18181B)] transition group-hover:text-[var(--sf-color-primary,#0F5C54)] ${
              compact ? "text-[12.5px]" : "text-[13.5px]"
            }`}
          >
            {product.title}
          </h3>
        </button>

        <div className="flex items-end justify-between gap-1.5 pt-0.5">
          <div className="min-w-0">
            <div
              className={`font-bold leading-tight text-[var(--sf-color-text,#18181B)] ${
                compact ? "text-[13px]" : "text-[14.5px]"
              }`}
            >
              {formatShowcaseMoney(price)}
            </div>
            {discount && compareAtPrice ? (
              <div className="text-[11px] text-[var(--sf-color-text-muted,#63636B)] line-through">
                {formatShowcaseMoney(compareAtPrice)}
              </div>
            ) : null}
          </div>

          {showCart ? (
            <button
              type="button"
              onClick={handleAdd}
              data-added={added ? "true" : "false"}
              aria-label={added ? "تمت الإضافة إلى السلة" : "أضف إلى السلة"}
              className="-m-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center active:scale-[0.95]"
            >
              <span
                className={`grid size-9 place-items-center rounded-[10px] border transition ${
                  added
                    ? "border-[var(--sf-color-primary,#0F5C54)] bg-[var(--sf-color-primary,#0F5C54)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                    : "border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text,#18181B)] hover:border-[var(--sf-color-primary,#0F5C54)] hover:bg-[var(--sf-color-primary,#0F5C54)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                }`}
              >
                {added ? (
                  <RuneCheckIcon className="size-4" />
                ) : (
                  <RuneBagIcon className="size-4" />
                )}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
