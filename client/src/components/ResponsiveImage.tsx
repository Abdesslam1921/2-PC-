import { forwardRef, type ImgHTMLAttributes } from "react";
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

export const ResponsiveImage = forwardRef<
  HTMLImageElement,
  ResponsiveImageProps
>(function ResponsiveImage(
  {
    src,
    alt,
    sizes,
    loading = "lazy",
    decoding = "async",
    fetchPriority,
    ...rest
  },
  ref
) {
  const srcSet = buildResponsiveSrcSet(src);
  return (
    <img
      ref={ref}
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
});
