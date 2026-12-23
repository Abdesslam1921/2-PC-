// Shared image variant contract (server pipeline + future ResponsiveImage).
// A processed image's master URL ends with `-w<width>.webp`. Its other sizes are
// every standard width smaller than its own width, plus its own width. This lets
// clients derive the srcset from the master filename without a manifest.

export const STANDARD_IMAGE_WIDTHS = [320, 640, 960, 1600] as const;
export const MAX_IMAGE_EDGE = 2400;
export const OG_IMAGE_WIDTH = 1200;

export function planImageWidths(masterWidth: number): number[] {
  const width = Math.round(masterWidth);
  if (!Number.isFinite(width) || width <= 0) return [];
  const widths: number[] = STANDARD_IMAGE_WIDTHS.filter(
    candidate => candidate < width
  );
  widths.push(width);
  return Array.from(new Set(widths)).sort((a, b) => a - b);
}

export function imageVariantKey(baseKey: string, width: number): string {
  return `${baseKey}-w${Math.round(width)}.webp`;
}

export function imageOgKey(baseKey: string): string {
  return `${baseKey}-og-${OG_IMAGE_WIDTH}.jpg`;
}

const MASTER_VARIANT_RE = /-w(\d+)\.webp$/i;

/** Returns the width encoded in a processed master URL, or null for legacy URLs. */
export function parseMasterVariantWidth(url: string): number | null {
  const match = MASTER_VARIANT_RE.exec(url);
  if (!match) return null;
  const width = Number(match[1]);
  return Number.isFinite(width) && width > 0 ? Math.round(width) : null;
}

export function masterVariantBase(url: string): string | null {
  return parseMasterVariantWidth(url) === null ? null : url.replace(MASTER_VARIANT_RE, "");
}

const IMMUTABLE_VARIANT_KEY_RE =
  /(?:^|\/)[^/]+-[a-f0-9]{8}-[a-f0-9]{6}-(?:w\d+\.webp|og-1200\.jpg)$/i;

/**
 * True only for keys created by the image pipeline (content hash + unique
 * suffix + variant name). Such files are never overwritten, so they are safe to
 * cache immutably.
 */
export function isImmutableImageVariantKey(key: string): boolean {
  return IMMUTABLE_VARIANT_KEY_RE.test(key);
}
