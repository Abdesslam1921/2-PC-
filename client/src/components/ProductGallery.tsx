import { ResponsiveImage } from "@/components/ResponsiveImage";
import { LCP_FETCH_PRIORITY } from "@/lib/perfFlags";
import { ChevronLeft, ChevronRight, ShoppingBag, X, ZoomIn, ZoomOut } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";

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
  className?: string;
}

export function ProductGallery({
  images,
  title,
  activeIndex,
  onActiveIndexChange,
  badge,
  imageFit = "cover",
  frameless = false,
  className = "",
}: ProductGalleryProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const skipSyncUntilRef = useRef(0);

  const count = images.length;
  const currentIndex = count > 0 ? Math.min(activeIndex ?? internalIndex, count - 1) : 0;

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

  const activeImage = images[currentIndex];
  const navBtn = "grid min-h-11 min-w-11 place-items-center rounded-full active:scale-[0.98] transition";

  return (
    <div className={className} onKeyDown={handleGalleryKeyDown}>
      <div
        className={
          frameless
            ? "relative overflow-hidden bg-transparent"
            : "relative overflow-hidden rounded-[20px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]"
        }
      >
        {count > 0 ? (
          <div ref={trackRef} onScroll={handleTrackScroll} className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => { setIndex(index, false); setLightboxOpen(true); }}
                aria-label={`تكبير صورة ${title}${count > 1 ? ` (${index + 1} من ${count})` : ""}`}
                className={`group relative block aspect-square w-full shrink-0 snap-center cursor-zoom-in overflow-hidden text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--sf-color-primary,#0F5C54)] ${
                  frameless ? "bg-transparent" : "bg-[var(--sf-color-surface-muted,#F2F2EE)]"
                }`}
              >
                {failedImages[image.url] ? (
                  <div className="grid size-full place-items-center bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]">
                    <ShoppingBag className="size-14 opacity-45" />
                  </div>
                ) : (
                  <ResponsiveImage
                    src={image.url}
                    alt={image.alt || title}
                    sizes="(max-width: 1024px) 100vw, 560px"
                    width={1024}
                    height={1024}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? LCP_FETCH_PRIORITY : undefined}
                    decoding="async"
                    onError={() =>
                      setFailedImages(prev =>
                        prev[image.url] ? prev : { ...prev, [image.url]: true }
                      )
                    }
                    className={
                      imageFit === "contain"
                        ? frameless
                          ? "size-full object-contain transition-transform duration-300 ease-out lg:group-hover:scale-[1.02]"
                          : "size-full object-contain p-3 transition-transform duration-300 ease-out sm:p-6 lg:group-hover:scale-[1.02]"
                        : "size-full object-cover transition-transform duration-300 ease-out lg:group-hover:scale-[1.03]"
                    }
                  />
                )}
                <span aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3.5 hidden items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-bold text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 lg:inline-flex lg:group-hover:opacity-100">
                  <ZoomIn className="size-3.5" /> تكبير
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid aspect-square place-items-center bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]">
            <ShoppingBag className="size-16 opacity-60" />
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
          {images.map((image, index) => (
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
              {failedImages[image.url] ? (
                <div className="grid size-full place-items-center bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]">
                  <ShoppingBag className="size-5 opacity-45" />
                </div>
              ) : (
                <ResponsiveImage
                  src={image.url}
                  alt=""
                  sizes="72px"
                  width={144}
                  height={144}
                  loading="lazy"
                  onError={() =>
                    setFailedImages(prev =>
                      prev[image.url] ? prev : { ...prev, [image.url]: true }
                    )
                  }
                  className={
                    imageFit === "contain"
                      ? frameless
                        ? "size-full object-contain"
                        : "size-full object-contain p-1"
                      : "size-full object-cover"
                  }
                />
              )}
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
