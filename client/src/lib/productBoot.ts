import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

export const BOOT_PRODUCT_SCRIPT_ID = "sf-boot-product";

export type BootProduct =
  inferRouterOutputs<AppRouter>["products"]["publicGet"];

/**
 * Read the server-injected public product payload for the exact product id in
 * the current route. Returns null when absent, malformed, or for another
 * product; the normal tRPC query then loads the data.
 */
export function readBootProduct(productId: number): BootProduct | null {
  if (typeof document === "undefined") return null;
  if (!Number.isSafeInteger(productId) || productId <= 0) return null;
  const element = document.getElementById(BOOT_PRODUCT_SCRIPT_ID);
  if (!element || element.getAttribute("type") !== "application/json") {
    return null;
  }
  try {
    const parsed = JSON.parse(element.textContent ?? "") as {
      id?: unknown;
      images?: unknown;
      variants?: unknown;
      offers?: unknown;
    } | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (Number(parsed.id) !== productId) return null;
    if (
      !Array.isArray(parsed.images) ||
      !Array.isArray(parsed.variants) ||
      !Array.isArray(parsed.offers)
    ) {
      return null;
    }
    return parsed as BootProduct;
  } catch {
    return null;
  }
}
