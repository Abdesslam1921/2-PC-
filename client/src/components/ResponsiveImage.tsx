import type { ImgHTMLAttributes } from "react";
import {
  masterVariantBase,
  parseMasterVariantWidth,
  planImageWidths,
} from "@shared/media/imageVariants";

export type ResponsiveImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "srcSet" | "sizes"
> & {
  src: string;
  alt: string;
  sizes?: string;
};

/**
 * Derives a srcset only from pipeline-processed master URLs
 * (`...-w<W>.webp`). Legacy URLs return undefined so the browser gets a plain
 * `<img src>` with no srcset at all.
 */
export function buildResponsiveSrcSet(src: string): string | undefined {
  const masterWidth = parseMasterVariantWidth(src);
  const base = masterVariantBase(src);
  if (!masterWidth || !base) return undefined;
  const widths = planImageWidths(masterWidth);
  if (widths.length === 0) return undefined;
  return widths.map(width => `${base}-w${width}.webp ${width}w`).join(", ");
}

export function ResponsiveImage({
  src,
  alt,
  sizes,
  loading = "lazy",
  decoding = "async",
  fetchPriority,
  ...rest
}: ResponsiveImageProps) {
  const srcSet = buildResponsiveSrcSet(src);
  return (
    <img
      src={src}
      alt={alt}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      {...rest}
    />
  );
}
