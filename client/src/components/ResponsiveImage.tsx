import type { ImgHTMLAttributes } from "react";
import { buildResponsiveSrcSet } from "@shared/media/responsiveImage";

export { buildResponsiveSrcSet };

export type ResponsiveImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "srcSet" | "sizes"
> & {
  src: string;
  alt: string;
  sizes?: string;
};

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
