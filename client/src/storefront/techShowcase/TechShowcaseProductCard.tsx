import { useEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { TechShowcasePlaceholder } from "./TechShowcasePlaceholder";
import {
  formatTechMoney,
  getTechProductCoverUrl,
  resolveTechPrice,
  type TechProduct,
} from "./types";

export function TechShowcaseProductCard({
  product,
  onOpen,
  onAdd,
  showCart = true,
  sizes = "(max-width: 768px) 50vw, 33vw",
  knownBroken = false,
  onImageBroken,
  compactPlaceholder = false,
}: {
  product: TechProduct;
  onOpen: (product: TechProduct) => void;
  onAdd: (product: TechProduct) => boolean;
  showCart?: boolean;
  sizes?: string;
  knownBroken?: boolean;
  onImageBroken?: (url: string) => void;
  compactPlaceholder?: boolean;
}) {
  const { price, compareAtPrice, discount } = resolveTechPrice(product);
  const cover = product.images[0];
  const coverUrl = getTechProductCoverUrl(product);
  const [added, setAdded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const timerRef = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onImageBrokenRef = useRef(onImageBroken);
  onImageBrokenRef.current = onImageBroken;

  const markBroken = () => {
    setImageFailed(true);
    if (coverUrl) onImageBrokenRef.current?.(coverUrl);
  };

  useEffect(() => {
    setImageFailed(false);
  }, [coverUrl]);

  const showImage = Boolean(coverUrl && !imageFailed && !knownBroken);

  useEffect(() => {
    if (!showImage) return;
    const img = imgRef.current;
    if (!img) return;
    const checkBroken = () => {
      if (!img.complete) return false;
      if (img.naturalWidth === 0) markBroken();
      return true;
    };
    if (checkBroken()) return;
    let ticks = 0;
    let pollId: number | null = null;
    const stopPoll = () => {
      if (pollId !== null) {
        window.clearInterval(pollId);
        pollId = null;
      }
    };
    const handleError = () => {
      stopPoll();
      markBroken();
    };
    const handleLoad = () => {
      stopPoll();
    };
    img.addEventListener("error", handleError);
    img.addEventListener("load", handleLoad);
    pollId = window.setInterval(() => {
      ticks += 1;
      if (checkBroken() || ticks >= 20) stopPoll();
    }, 250);
    return () => {
      stopPoll();
      img.removeEventListener("error", handleError);
      img.removeEventListener("load", handleLoad);
    };
  }, [coverUrl, showImage]);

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
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)] transition hover:border-[#BFDBFE] hover:shadow-md">
      <button
        type="button"
        onClick={() => onOpen(product)}
        className={`relative block w-full shrink-0 overflow-hidden bg-[var(--sf-color-surface-muted,#E8EDF5)] p-0 ${
          !showImage && compactPlaceholder ? "aspect-[4/3]" : "aspect-[4/5]"
        }`}
      >
        {showImage ? (
          <ResponsiveImage
            ref={imgRef}
            src={coverUrl}
            alt={cover?.altText ?? product.title}
            sizes={sizes}
            loading="lazy"
            onError={markBroken}
            className="size-full object-cover object-center text-transparent transition-transform duration-500 ease-out md:group-hover:scale-[1.03]"
          />
        ) : (
          <TechShowcasePlaceholder
            kind="product"
            title={product.title}
            eyebrow={product.collectionName || "منتج تقني"}
            caption="معاينة التفاصيل"
            compact={compactPlaceholder}
          />
        )}
        {discount ? (
          <span
            dir="ltr"
            className="absolute right-2.5 top-2.5 rounded-full bg-[var(--sf-color-accent,#1D4ED8)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white"
          >
            -{discount}%
          </span>
        ) : null}
        {product.isDemo ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0B1220]/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
            تجريبي
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        {product.collectionName ? (
          <span className="text-[11px] font-bold text-[var(--sf-color-accent,#1D4ED8)]">
            {product.collectionName}
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => onOpen(product)}
          className="block w-full text-right"
        >
          <h3 className="line-clamp-2 min-h-[2.6rem] text-[13.5px] font-extrabold leading-[1.45] text-[var(--sf-color-text,#0B1220)] transition-colors group-hover:text-[var(--sf-color-accent,#1D4ED8)] sm:text-[14.5px]">
            {product.title}
          </h3>
        </button>

        <div className="mt-auto flex flex-col gap-2.5 pt-1.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[15px] font-black text-[var(--sf-color-text,#0B1220)] [font-family:var(--sf-font-price,var(--font-sans))] sm:text-[16px]">
              {formatTechMoney(price, product.currency)}
            </span>
            {discount && compareAtPrice ? (
              <span className="text-[12px] font-semibold text-[var(--sf-color-text-muted,#475569)] line-through [font-family:var(--sf-font-price,var(--font-sans))]">
                {formatTechMoney(compareAtPrice, product.currency)}
              </span>
            ) : null}
          </div>

          {showCart ? (
            <button
              type="button"
              onClick={handleAdd}
              disabled={product.isDemo}
              aria-disabled={product.isDemo ? "true" : undefined}
              data-added={added ? "true" : "false"}
              aria-label={
                product.isDemo
                  ? "منتج تجريبي للمعاينة فقط"
                  : added
                    ? "تمت الإضافة إلى السلة"
                    : "أضف إلى السلة"
              }
              className={`btn-press inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-4 text-[12px] font-extrabold transition active:scale-[0.98] ${
                product.isDemo
                  ? "cursor-not-allowed border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text-muted,#475569)] opacity-80"
                  : added
                    ? "border-[var(--sf-color-accent,#1D4ED8)] bg-[var(--sf-color-accent,#1D4ED8)] text-white"
                    : "border-[var(--sf-color-primary,#0B1220)] bg-transparent text-[var(--sf-color-text,#0B1220)] hover:bg-[var(--sf-color-primary,#0B1220)] hover:text-white"
              }`}
            >
              {product.isDemo ? (
                <span>للمعاينة فقط</span>
              ) : added ? (
                <>
                  <Check className="size-4" strokeWidth={2.2} />
                  <span>تمت الإضافة</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="size-3.5" strokeWidth={2} />
                  <span>أضف إلى السلة</span>
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
