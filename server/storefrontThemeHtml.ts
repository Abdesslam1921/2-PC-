import type { Request } from "express";
import type { Store } from "../drizzle/schema";
import { resolvePublicConfigForStore } from "./storefrontPublic";
import {
  buildStorefrontThemeCss,
  resolveStorefrontThemeTokens,
} from "../shared/storefront/themeResolve";
import { requestPath } from "./seoRoutes";
import { legalPageFromPath } from "../shared/storefront/storePublicSettings";

const THEME_STYLE_ID = "sf-theme-tokens";
const THEME_META_NAME = "sf-theme-active";
const STYLE_TAG_RE = new RegExp(
  `<style[^>]*id=["']${THEME_STYLE_ID}["'][^>]*>[\\s\\S]*?<\\/style>`,
  "gi"
);
const META_TAG_RE = new RegExp(
  `<meta[^>]*name=["']${THEME_META_NAME}["'][^>]*>`,
  "gi"
);

/**
 * Customer-facing routes that receive the storefront theme in `<head>`.
 * Dashboard, auth and editor/builder/theme routes are deliberately excluded.
 */
export function isThemedStorefrontHtmlPath(path: string): boolean {
  if (!path) return false;
  if (path === "/" || path === "/store" || path === "/store/") return true;
  if (/^\/p\/\d+\/?$/.test(path)) return true;
  if (/^\/b\/[^/]+\/?$/.test(path)) return true;
  if (/^\/store\/category\/[^/]+\/?$/.test(path)) return true;
  if (path === "/store/cart" || path === "/store/cart/") return true;
  if (path === "/store/checkout" || path === "/store/checkout/") return true;
  if (legalPageFromPath(path)) return true;
  return false;
}

export function stripStorefrontThemeTags(html: string): string {
  return html.replace(STYLE_TAG_RE, "").replace(META_TAG_RE, "");
}

export type StorefrontThemeHead = {
  css: string;
  templateKey: string;
  version: number | null;
};

/**
 * Build the scoped CSS + meta for a resolved published config. A null payload
 * (anomalous store with no published version) falls back to Modern tokens with
 * no version marker — matching the read-only Modern fallback served publicly.
 */
export function buildStorefrontThemeHead(input: {
  templateKey: string;
  theme: unknown;
  versionNumber?: number | null;
} | null): StorefrontThemeHead {
  const source = input ?? {
    templateKey: "modern",
    theme: {},
    versionNumber: null,
  };
  // Sanitize templateKey: only allow safe alphanumeric + hyphen/underscore strings
  let safeTemplate = "modern";
  if (typeof source.templateKey === "string" && /^[a-z0-9_-]{1,32}$/i.test(source.templateKey)) {
    safeTemplate = source.templateKey;
  }
  const { tokens } = resolveStorefrontThemeTokens(
    safeTemplate,
    source.theme
  );
  const css = buildStorefrontThemeCss(tokens);
  return { css, templateKey: safeTemplate, version: source.versionNumber ?? null };
}

function sanitizeNonce(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9+/=_-]{8,200}$/.test(value)
    ? value
    : "";
}

/**
 * Inject the storefront theme tokens into `<head>` before first paint.
 * Always called with a head (published config or the Modern fallback), so
 * storefront HTML never ships without its scoped theme tokens.
 */
export function injectStorefrontThemeHtml(
  html: string,
  head: StorefrontThemeHead,
  options: { nonce?: string } = {}
): string {
  const clean = stripStorefrontThemeTags(html);
  const nonce = sanitizeNonce(options.nonce);
  const versionAttr =
    head.version !== null ? ` data-sf-version="${Number(head.version)}"` : "";
  const templateAttr = ` data-sf-template="${head.templateKey}"`;
  const nonceAttr = nonce ? ` nonce="${nonce}"` : "";
  const meta = `<meta name="${THEME_META_NAME}" content="1"${versionAttr}${templateAttr}>`;
  const style = `<style id="${THEME_STYLE_ID}"${versionAttr}${nonceAttr}>${head.css}</style>`;
  const tags = `${meta}${style}`;
  if (/<\/head>/i.test(clean)) {
    return clean.replace(/<\/head>/i, `${tags}</head>`);
  }
  return `${clean}${tags}`;
}

export type StorefrontThemeResolver = (store: {
  id: number;
  name: string;
}) => Promise<{
  templateKey: string;
  config: { theme?: unknown };
  versionNumber?: number | null;
} | null>;

/**
 * Apply the storefront theme to a server-rendered HTML shell.
 * Safe fallback: any failure logs and leaves the HTML untouched.
 */
export async function applyStorefrontThemeToHtml(
  req: Request & { path?: string; route?: { path?: string } },
  html: string,
  store: Pick<Store, "id" | "name"> | null | undefined,
  options: {
    nonce?: string;
    resolve?: StorefrontThemeResolver;
  } = {}
): Promise<string> {
  if (req.method !== "GET" && req.method !== "HEAD") return html;
  const path = requestPath(req);
  if (!isThemedStorefrontHtmlPath(path)) return html;
  if (!store) return html;
  try {
    const resolve = options.resolve ?? resolvePublicConfigForStore;
    const payload = await resolve({ id: store.id, name: store.name });
    const head = buildStorefrontThemeHead(
      payload
        ? {
            templateKey: payload.templateKey,
            theme: payload.config?.theme ?? {},
            versionNumber: payload.versionNumber ?? null,
          }
        : null
    );
    return injectStorefrontThemeHtml(html, head, { nonce: options.nonce });
  } catch (error) {
    console.warn("[storefront-theme] head injection failed:", error);
    return html;
  }
}