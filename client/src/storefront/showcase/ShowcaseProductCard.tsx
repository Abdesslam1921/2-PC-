import { ShoppingBag } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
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
}: {
  product: ShowcaseProduct;
  onOpen: (id: number) => void;
  onAdd: (product: ShowcaseProduct) => void;
  sizes?: string;
}) {
  const { price, compareAtPrice, discount } = resolveShowcasePrice(product);
  const cover = product.images[0];

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(product.id)}
        className="relative block aspect-square w-full overflow-hidden rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] transition duration-300 group-hover:-translate-y-1 group-hover:border-[var(--sf-color-primary,#D62828)]"
      >
        {cover?.url ? (
          <ResponsiveImage
            src={cover.url}
            alt={cover.altText ?? product.title}
            sizes={sizes}
            loading="lazy"
            className="size-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid size-full place-items-center text-[var(--sf-color-text-muted,#475569)]">
            <ShoppingBag className="size-8 opacity-40" />
          </div>
        )}
        {discount ? (
          <span className="absolute right-3 top-3 rounded-full bg-[var(--sf-color-surface,#FFFFFF)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--sf-color-primary,#D62828)] shadow-xs">
            خصم {discount}%
          </span>
        ) : null}
      </button>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-2.5">
        <div>
          <button
            type="button"
            onClick={() => onOpen(product.id)}
            className="block w-full text-right"
          >
            <h3 className="line-clamp-2 text-[14px] font-bold leading-6 text-[var(--sf-color-text,#0F172A)] transition group-hover:text-[var(--sf-color-primary,#D62828)]">
              {product.title}
            </h3>
          </button>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-[15.5px] font-black text-[var(--sf-color-primary,#D62828)]">
              {formatShowcaseMoney(price)}
            </span>
            {compareAtPrice ? (
              <span className="text-[12px] text-[var(--sf-color-text-muted,#475569)] line-through">
                {formatShowcaseMoney(compareAtPrice)}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAdd(product)}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] px-3.5 py-2 text-[12.5px] font-extrabold text-[var(--sf-color-text,#0F172A)] transition hover:border-[var(--sf-color-primary,#D62828)] hover:bg-[var(--sf-color-primary,#D62828)] hover:text-[var(--sf-color-primary-foreground,#FFFFFF)]"
        >
          أضف إلى السلة
        </button>
      </div>
    </article>
  );
}
