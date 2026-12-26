import type { Request } from "express";
import type { Store } from "../drizzle/schema";
import {
  normalizeStorePublicPayload,
  type StorePublicPayload,
} from "../shared/storefront/storePublicSettings";
import { requestPath } from "./seoRoutes";
import { escapeJsonForHtml } from "./storefrontBootHtml";
import { readStorePublicSettingsFromStore } from "./storePublicSettings";

export const STORE_PUBLIC_SCRIPT_ID = "sf-store-public";

const SCRIPT_RE = new RegExp(
  `<script[^>]*id=["']${STORE_PUBLIC_SCRIPT_ID}["'][^>]*>[\\s\\S]*?<\\/script>`,
  "gi"
);

export function isStorefrontPublicSettingsPath(path: string): boolean {
  if (!path) return false;
  if (path === "/" || path === "/store" || path === "/store/") return true;
  if (/^\/p\/\d+\/?$/.test(path)) return true;
  if (/^\/b\/[^/]+\/?$/.test(path)) return true;
  if (/^\/store\/category\/[^/]+\/?$/.test(path)) return true;
  if (/^\/store\/(cart|checkout)\/?$/.test(path)) return true;
  if (/^\/store\/(privacy|terms|returns)\/?$/.test(path)) return true;
  return false;
}

export function buildStorePublicPayload(
  store: Pick<Store, "name" | "storePublicSettings" | "aiStyleConfig">
): StorePublicPayload {
  return normalizeStorePublicPayload(
    {
      storeName: store.name,
      ...readStorePublicSettingsFromStore(store),
    },
    store.name
  );
}

export function injectStorePublicSettingsHtml(
  html: string,
  payload: StorePublicPayload
): string {
  const clean = html.replace(SCRIPT_RE, "");
  const json = escapeJsonForHtml(JSON.stringify(payload));
  const tag = `<script id="${STORE_PUBLIC_SCRIPT_ID}" type="application/json">${json}</script>`;
  if (/<\/body>/i.test(clean)) {
    return clean.replace(/<\/body>/i, `${tag}</body>`);
  }
  return `${clean}${tag}`;
}

export function applyStorePublicSettingsToHtml(
  req: Request & { path?: string; route?: { path?: string } },
  html: string,
  store:
    | Pick<Store, "id" | "name" | "storePublicSettings" | "aiStyleConfig">
    | null
    | undefined
): string {
  if (req.method !== "GET" && req.method !== "HEAD") return html;
  if (!store) return html;
  if (!isStorefrontPublicSettingsPath(requestPath(req))) return html;
  try {
    return injectStorePublicSettingsHtml(
      html,
      buildStorePublicPayload(store)
    );
  } catch (error) {
    console.warn("[storefront-settings] HTML injection failed:", error);
    return html;
  }
}
