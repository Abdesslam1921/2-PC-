import type { Request } from "express";
import { getSlugFromHostname } from "./_core/stores";

export const STORE_HOST_META_NAME = "app-store-host";

/**
 * Tells the SPA shell whether the current request belongs to a store subdomain
 * (`store.abdou-store.com`) or to the main SaaS origin. The root route renders
 * the storefront only on a store host and the SaaS landing page otherwise.
 */
export function isStoreSubdomainRequest(
  req: Pick<Request, "headers">
): boolean {
  return getSlugFromHostname(req.headers.host ?? "") !== null;
}

export function injectStoreHostMeta(
  req: Pick<Request, "headers">,
  html: string
): string {
  const value = isStoreSubdomainRequest(req) ? "store" : "main";
  const cleaned = html.replace(
    new RegExp(
      `<meta\\s+name=["']${STORE_HOST_META_NAME}["'][^>]*>\\s*`,
      "gi"
    ),
    ""
  );
  const meta = `<meta name="${STORE_HOST_META_NAME}" content="${value}">`;
  if (/<\/head>/i.test(cleaned)) {
    return cleaned.replace(/<\/head>/i, `${meta}</head>`);
  }
  return `${cleaned}${meta}`;
}
