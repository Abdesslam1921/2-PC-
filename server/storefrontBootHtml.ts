import type { Request } from "express";
import type { Store } from "../drizzle/schema";
import { buildResponsiveSrcSet } from "../shared/media/responsiveImage";
import { getPublicStoreProduct, toPublicProduct } from "./db";
import { requestPath, seoStateFor } from "./seoRoutes";

export const BOOT_PRODUCT_SCRIPT_ID = "sf-boot-product";
export const LCP_PRELOAD_LINK_ID = "sf-lcp-preload";
export const LCP_IMAGE_SIZES = "(max-width: 1024px) 100vw, 560px";

export type StorefrontBootProductResolver = (
  id: number,
  storeId: number
) => Promise<unknown | null | undefined>;

const BOOT_TAG_RE = new RegExp(
  `<script[^>]*id=["']${BOOT_PRODUCT_SCRIPT_ID}["'][^>]*>[\\s\\S]*?<\\/script>`,
  "gi"
);
const LCP_PRELOAD_TAG_RE = new RegExp(
  `<link[^>]*id=["']${LCP_PRELOAD_LINK_ID}["'][^>]*>`,
  "gi"
);

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safePublicImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url || url.length > 600) return null;
  if (/[\s"'<>]/.test(url)) return null;
  if (url.startsWith("//")) return null;
  if (!url.startsWith("/") && !/^https?:\/\//i.test(url)) return null;
  return url;
}

/**
 * Serialize JSON for an inline `application/json` block inside HTML.
 *
 * `<`, `>`, `&`, U+2028 and U+2029 are emitted as unicode escapes, so the
 * payload can never terminate the script element or open an HTML comment, and
 * the JSON still decodes to the exact original strings.
 */
export function escapeJsonForHtml(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function sanitizeNonce(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9+/=_-]{8,200}$/.test(value)
    ? value
    : "";
}

export function stripProductBootTag(html: string): string {
  return html.replace(BOOT_TAG_RE, "");
}

export function injectProductBootHtml(
  html: string,
  product: unknown,
  options: { nonce?: string } = {}
): string {
  const clean = stripProductBootTag(html);
  const json = escapeJsonForHtml(JSON.stringify(product));
  const nonce = sanitizeNonce(options.nonce);
  const nonceAttr = nonce ? ` nonce="${nonce}"` : "";
  const tag = `<script id="${BOOT_PRODUCT_SCRIPT_ID}" type="application/json"${nonceAttr}>${json}</script>`;
  if (/<\/body>/i.test(clean)) {
    return clean.replace(/<\/body>/i, `${tag}</body>`);
  }
  return `${clean}${tag}`;
}

export function stripLcpPreloadTag(html: string): string {
  return html.replace(LCP_PRELOAD_TAG_RE, "");
}

export function injectProductImagePreloadHtml(
  html: string,
  imageUrl: unknown
): string {
  const clean = stripLcpPreloadTag(html);
  const safeUrl = safePublicImageUrl(imageUrl);
  if (!safeUrl) return clean;
  const srcSet = buildResponsiveSrcSet(safeUrl);
  const href = escapeHtmlAttribute(safeUrl);
  const srcSetAttr = srcSet
    ? ` imagesrcset="${escapeHtmlAttribute(srcSet)}" imagesizes="${LCP_IMAGE_SIZES}"`
    : "";
  const tag = `<link id="${LCP_PRELOAD_LINK_ID}" rel="preload" as="image" href="${href}"${srcSetAttr}>`;
  if (/<\/head>/i.test(clean)) {
    return clean.replace(/<\/head>/i, `${tag}</head>`);
  }
  return `${tag}${clean}`;
}

export type ApplyProductBootOptions = {
  nonce?: string;
  resolveProduct?: StorefrontBootProductResolver;
};

/**
 * Inject the public product payload for `/p/:id` into the server HTML shell.
 *
 * - Only GET/HEAD product routes with a resolved store are eligible.
 * - Tenant isolation: the product is always resolved for `store.id`, and an
 *   explicit `storeId` mismatch refuses injection.
 * - Only the public product shape is serialized (cost fields and raw digital
 *   file refs are stripped before escaping).
 * - Any failure leaves the HTML untouched so the SPA can fetch normally.
 */
export async function applyProductBootToHtml(
  req: Request & { path?: string; route?: { path?: string } },
  html: string,
  store: Pick<Store, "id" | "name"> | null | undefined,
  options: ApplyProductBootOptions = {}
): Promise<string> {
  if (req.method !== "GET" && req.method !== "HEAD") return html;
  if (!store) return html;
  const match = requestPath(req).match(/^\/p\/(\d+)\/?$/);
  if (!match) return html;
  const id = Number(match[1]);
  if (!Number.isSafeInteger(id) || id <= 0) return html;

  try {
    let candidate: unknown = null;
    const state = seoStateFor(req);
    if (
      state &&
      state.kind === "public-product" &&
      state.index &&
      state.product &&
      state.store &&
      state.store.id === store.id &&
      Number((state.product as { id?: unknown }).id) === id
    ) {
      candidate = state.product;
    } else {
      candidate =
        (await (options.resolveProduct ?? getPublicStoreProduct)(
          id,
          store.id
        )) ?? null;
    }
    if (!candidate || typeof candidate !== "object") return html;

    const raw = candidate as {
      id?: unknown;
      storeId?: unknown;
      images?: unknown;
      variants?: unknown;
      offers?: unknown;
    };
    if (Number(raw.id) !== id) return html;
    if (raw.storeId != null && Number(raw.storeId) !== store.id) return html;
    if (
      !Array.isArray(raw.images) ||
      !Array.isArray(raw.variants) ||
      !Array.isArray(raw.offers)
    ) {
      return html;
    }

    const safeProduct = toPublicProduct(
      candidate as Parameters<typeof toPublicProduct>[0]
    );
    const firstImage = (
      safeProduct as { images?: Array<{ url?: unknown }> }
    ).images?.[0];
    const withBoot = injectProductBootHtml(html, safeProduct, {
      nonce: options.nonce,
    });
    return injectProductImagePreloadHtml(withBoot, firstImage?.url);
  } catch (error) {
    console.warn("[storefront-boot] product injection failed:", error);
    return html;
  }
}
