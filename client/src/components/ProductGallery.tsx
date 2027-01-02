import { ResponsiveImage } from "@/components/ResponsiveImage";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import {
  ChevronLeft,
  ChevronRight,
  Package,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface ProductGalleryImage {
  id: number;
  url: string;
  alt?: string | null;
}

export interface ProductGalleryProps {
  images: ProductGalleryImage[];
  title: string;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  badge?: ReactNode;
  imageFit?: "cover" | "contain";
  /** Renders gallery and thumbnails without card border/padded box (Luxury Minimal). */
  frameless?: boolean;
  /** Visual placeholder variant when no valid product image exists. */
  placeholderVariant?: "default" | "editorial";
  /** Optional category/collection eyebrow rendered in the editorial empty placeholder. */
  placeholderEyebrow?: string;
  /** Custom placeholder element rendered when no valid product image exists. */
  emptyPlaceholder?: ReactNode;
  className?: string;
}

function GallerySlideImage({
  src,
  alt,
  sizes,
  width,
  height,
  loading,
  fetchPriority,
  className,
  onFail,
}: {
  src: string;
  alt: string;
  sizes: string;
  width: number;
  height: number;
  loading: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  className: string;
  onFail: (url: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const checkBroken = () => {
      if (!img.complete) return false;
      if (img.naturalWidth === 0) {
        onFailRef.current(src);
      }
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
      onFailRef.current(src);
    };
    const handleLoad = () => {
      stopPoll();
    };
    img.addEventListener("error", handleError);
    img.addEventListener("load", handleLoad);
    pollId = window.setInterval(() => {
      ticks += 1;
      if (checkBroken() || ticks >= 20) {
        stopPoll();
      }
    }, 250);
    return () => {
      stopPoll();
      img.removeEventListener("error", handleError);
      img.removeEventListener("load", handleLoad);
    };
  }, [src]);

  return (
    <ResponsiveImage
      ref={imgRef}
      src={src}
      alt={alt}
      sizes={sizes}
      width={width}
      height={height}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onError={() => onFailRef.current(src)}
      className={`${className} text-transparent`}
    />
  );
}

export function ProductGallery({
  images,
  title,
  activeIndex,
  onActiveIndexChange,
  badge,
  imageFit = "cover",
  frameless = false,
  placeholderVariant = "default",
  placeholderEyebrow,
  emptyPlaceholder,
  className = "",
}: ProductGalleryProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const skipSyncUntilRef = useRef(0);

  const imagesKey = images.map(image => `${image.id}:${image.url}`).join("|");
  useEffect(() => {
    setFailedImages({});
  }, [imagesKey]);

  const markImageFailed = useCallback((url: string) => {
    const key = url.trim();
    if (!key) return;
    setFailedImages(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const validImages = useMemo(
    () =>
      images.filter(image => {
        const url = image.url?.trim();
        return Boolean(url && !failedImages[url]);
      }),
    [images, failedImages]
  );

  const count = validImages.length;
  const currentIndex = count > 0 ? Math.min(activeIndex ?? internalIndex, count - 1) : 0;

  useEffect(() => {
    if (activeIndex === undefined || count <= 0) return;
    const clamped = Math.max(0, Math.min(activeIndex, count - 1));
    setInternalIndex(clamped);
    setZoomed(false);
    const track = trackRef.current;
    if (track && track.clientWidth > 0) {
      const rtl = getComputedStyle(track).direction === "rtl";
      const targetLeft = (rtl ? -clamped : clamped) * track.clientWidth;
      if (Math.abs(track.scrollLeft - targetLeft) > 2) {
        skipSyncUntilRef.current = Date.now() + 360;
        track.scrollTo?.({ left: targetLeft, behavior: "smooth" });
      }
    }
  }, [activeIndex, count]);

  useEffect(() => {
    if (count > 0 && internalIndex >= count) {
      setInternalIndex(count - 1);
      onActiveIndexChange?.(count - 1);
    } else if (count === 0 && lightboxOpen) {
      setLightboxOpen(false);
      setZoomed(false);
    }
  }, [count, internalIndex, lightboxOpen, onActiveIndexChange]);

  const setIndex = useCallback(
    (next: number, scrollTrack = true) => {
      if (count <= 0) return;
      const clamped = ((next % count) + count) % count;
      setInternalIndex(clamped);
      onActiveIndexChange?.(clamped);
      setZoomed(false);
      const track = trackRef.current;
      if (scrollTrack && track && track.clientWidth > 0) {
        const rtl = getComputedStyle(track).direction === "rtl";
        skipSyncUntilRef.current = Date.now() + 360;
        track.scrollTo?.({ left: (rtl ? -clamped : clamped) * track.clientWidth, behavior: "smooth" });
      }
    },
    [count, onActiveIndexChange]
  );

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setZoomed(false);
  }, []);

  const handleTrackScroll = () => {
    if (Date.now() < skipSyncUntilRef.current || rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const track = trackRef.current;
      if (!track || track.clientWidth <= 0 || count <= 1) return;
      const next = Math.max(0, Math.min(count - 1, Math.round(Math.abs(track.scrollLeft) / track.clientWidth)));
      if (next !== currentIndex) {
        setInternalIndex(next);
        onActiveIndexChange?.(next);
      }
    });
  };

  useEffect(() => () => { if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current); }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeLightbox();
      else if (event.key === "ArrowLeft" && count > 1) setIndex(currentIndex + 1);
      else if (event.key === "ArrowRight" && count > 1) setIndex(currentIndex - 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxOpen, count, currentIndex, setIndex, closeLightbox]);

  const handleGalleryKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1 || lightboxOpen) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); setIndex(currentIndex + 1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); setIndex(currentIndex - 1); }
  };

  const activeImage = validImages[currentIndex];
  const navBtn = "grid min-h-11 min-w-11 place-items-center rounded-full active:scale-[0.98] transition";

  return (
    <div
      className={className}
      data-active-index={currentIndex}
      onKeyDown={handleGalleryKeyDown}
    >
      <div
        className={
          frameless
            ? "relative overflow-hidden bg-transparent"
            : "relative overflow-hidden rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]"
        }
      >
        {count > 0 ? (
          <div ref={trackRef} onScroll={handleTrackScroll} className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {validImages.map((image, index) => (
              <button
                key={image.id}
                type="button"
                data-active-slide={index === currentIndex ? "true" : "false"}
                onClick={() => { setIndex(index, false); setLightboxOpen(true); }}
                aria-label={`تكبير صورة ${title}${count > 1 ? ` (${index + 1} من ${count})` : ""}`}
                className={`group relative block aspect-square w-full shrink-0 snap-center cursor-zoom-in overflow-hidden text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--sf-color-primary,#0F5C54)] ${
                  frameless ? "bg-transparent" : "bg-[var(--sf-color-surface-muted,#F2F2EE)]"
                }`}
              >
                <GallerySlideImage
                  src={image.url.trim()}
                  alt={image.alt || title}
                  sizes="(max-width: 1024px) 100vw, 560px"
                  width={1024}
                  height={1024}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? LCP_FETCH_PRIORITY : undefined}
                  onFail={markImageFailed}
                  className={
                    imageFit === "contain"
                      ? frameless
                        ? "size-full object-contain transition-transform duration-300 ease-out lg:group-hover:scale-[1.02]"
                        : "size-full object-contain p-3 transition-transform duration-300 ease-out sm:p-6 lg:group-hover:scale-[1.02]"
                      : "size-full object-cover transition-transform duration-300 ease-out lg:group-hover:scale-[1.03]"
                  }
                />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3.5 hidden items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-bold text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 lg:inline-flex lg:group-hover:opacity-100">
                  <ZoomIn className="size-3.5" /> تكبير
                </span>
              </button>
            ))}
          </div>
        ) : emptyPlaceholder ? (
          emptyPlaceholder
        ) : placeholderVariant === "editorial" ? (
          <div
            data-gallery-empty-placeholder="true"
            className="relative flex aspect-[16/10] w-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(145deg,var(--sf-color-surface-raised,#111111)_0%,#1B1B20_58%,#26262E_100%)] px-6 py-8 text-center text-[var(--sf-color-text-inverted,#FFFFFF)] sm:aspect-[16/9]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, rgba(255,255,255,0.045) 0 1px, transparent 1px 14px)",
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,color-mix(in_oklab,var(--sf-color-accent,#C83214)_24%,transparent),transparent_58%)]"
            />
            <div className="relative z-10 flex max-w-md flex-col items-center">
              <span
                aria-hidden="true"
                className="mb-3 h-0.5 w-10 rounded-full bg-[var(--sf-color-accent,#C83214)]"
              />
              <span
                aria-hidden="true"
                className="grid size-13 place-items-center rounded-xl border border-white/15 bg-white/10"
              >
                <Package className="size-6 text-white" strokeWidth={1.8} />
              </span>
              {placeholderEyebrow ? (
                <span className="mt-3 text-[11px] font-extrabold tracking-wide text-[#FF8B73]">
                  {placeholderEyebrow}
                </span>
              ) : null}
              <p className="mt-1 text-[16px] font-black leading-snug text-white [text-wrap:balance] sm:text-[18px]">
                {title}
              </p>
              <span className="mt-1.5 text-[12px] font-medium text-white/65">
                لا تتوفر صورة للمنتج حالياً
              </span>
            </div>
          </div>
        ) : (
          <div
            data-gallery-empty-placeholder="true"
            className="grid aspect-[4/3] place-items-center bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]"
          >
            <ShoppingBag className="size-14 opacity-50" />
          </div>
        )}
        {badge ? <div className="pointer-events-none absolute right-3.5 top-3.5 z-10 flex flex-wrap gap-1.5">{badge}</div> : null}
        {count > 1 ? (
          <>
            <span dir="ltr" data-testid="gallery-counter" className="pointer-events-none absolute bottom-3.5 left-3.5 z-10 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-sm">
              {currentIndex + 1} / {count}
            </span>
            <button type="button" onClick={() => setIndex(currentIndex - 1)} aria-label="الصورة السابقة" className="btn-press absolute right-3 top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]/90 text-[var(--sf-color-text,#18181B)] shadow-sm backdrop-blur-sm hover:bg-[var(--sf-color-surface,#FFFFFF)] active:scale-[0.98] lg:grid">
              <ChevronRight className="size-5" />
            </button>
            <button type="button" onClick={() => setIndex(currentIndex + 1)} aria-label="الصورة التالية" className="btn-press absolute left-3 top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]/90 text-[var(--sf-color-text,#18181B)] shadow-sm backdrop-blur-sm hover:bg-[var(--sf-color-surface,#FFFFFF)] active:scale-[0.98] lg:grid">
              <ChevronLeft className="size-5" />
            </button>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <div className="sections-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {validImages.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(index)}
              aria-label={`عرض الصورة ${index + 1} من ${count}`}
              aria-pressed={index === currentIndex}
              className={
                frameless
                  ? `size-[68px] shrink-0 overflow-hidden rounded-[var(--sf-radius-lg,2px)] border bg-transparent opacity-100 transition duration-200 active:scale-[0.98] sm:size-[76px] ${index === currentIndex ? "border-[var(--sf-color-primary,#111111)]" : "border-transparent opacity-70 hover:opacity-100"}`
                  : `size-[68px] shrink-0 overflow-hidden rounded-[10px] border-2 bg-[var(--sf-color-surface-muted,#F2F2EE)] opacity-100 transition duration-200 active:scale-[0.98] sm:size-[76px] ${index === currentIndex ? "border-[var(--sf-color-primary,#0F5C54)] ring-2 ring-[var(--sf-color-primary,#0F5C54)]/25" : "border-[var(--sf-color-border,#E6E6E1)] hover:border-[var(--sf-color-text-muted,#63636B)]"}`
              }
            >
              <GallerySlideImage
                src={image.url.trim()}
                alt=""
                sizes="72px"
                width={144}
                height={144}
                loading={index < 6 ? "eager" : "lazy"}
                onFail={markImageFailed}
                className={
                  imageFit === "contain"
                    ? frameless
                      ? "size-full object-contain"
                      : "size-full object-contain p-1"
                    : "size-full object-cover"
                }
              />
            </button>
          ))}
        </div>
      ) : null}

      {lightboxOpen && activeImage ? (
        <div role="dialog" aria-modal="true" aria-label={`معاينة صور ${title}`} dir="rtl" onClick={e => { if (e.target === e.currentTarget) closeLightbox(); }} className="fixed inset-0 z-[70] flex flex-col bg-black/92 p-3 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={closeLightbox} aria-label="إغلاق المعاينة" className={`${navBtn} bg-white/12 text-white hover:bg-white/22`}><X className="size-5" /></button>
              <button type="button" onClick={() => setZoomed(z => !z)} aria-label={zoomed ? "تصغير الصورة" : "تكبير الصورة 2x"} aria-pressed={zoomed} className={`${navBtn} bg-white/12 text-white hover:bg-white/22`}>
                {zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
              </button>
            </div>
            {count > 1 ? <span dir="ltr" className="rounded-full bg-white/12 px-3 py-1.5 text-xs font-bold text-white">{currentIndex + 1} / {count}</span> : null}
          </div>
          <div onClick={e => { if (e.target === e.currentTarget) closeLightbox(); }} className="relative flex flex-1 items-center justify-center overflow-auto py-4">
            {count > 1 ? (
              <button type="button" onClick={() => setIndex(currentIndex - 1)} aria-label="الصورة السابقة" className={`${navBtn} fixed right-3 top-1/2 z-10 -translate-y-1/2 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:right-6`}><ChevronRight className="size-5" /></button>
            ) : null}
            <button type="button" onClick={() => setZoomed(z => !z)} aria-label={zoomed ? "إلغاء التكبير" : "تكبير الصورة مرتين"} data-zoomed={zoomed ? "true" : "false"} className={`max-h-[82vh] max-w-[92vw] overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}`}>
              <img src={activeImage.url} alt={activeImage.alt || title} style={{ transform: zoomed ? "scale(2)" : "scale(1)" }} className="max-h-[80vh] max-w-[90vw] object-contain transition-transform duration-200 ease-out" />
            </button>
            {count > 1 ? (
              <button type="button" onClick={() => setIndex(currentIndex + 1)} aria-label="الصورة التالية" className={`${navBtn} fixed left-3 top-1/2 z-10 -translate-y-1/2 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:left-6`}><ChevronLeft className="size-5" /></button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
