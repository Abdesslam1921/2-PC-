import {
  masterVariantBase,
  parseMasterVariantWidth,
  planImageWidths,
} from "./imageVariants";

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
