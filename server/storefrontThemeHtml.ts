import type { Request } from "express";
import type { Store } from "../drizzle/schema";
import { resolvePublicConfigForStore } from "./storefrontPublic";
import {
  buildStorefrontThemeCss,
  resolveStorefrontThemeTokens,
} from "../shared/storefront/themeResolve";
import { requestPath } from "./seoRoutes";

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
  return false;
}

export function stripStorefrontThemeTags(html: string): string {
  return html.replace(STYLE_TAG_RE, "").replace(META_TAG_RE, "");
}

export type StorefrontThemeHead = {
  css: string;
  version: number | null;
};

/** Build the scoped CSS + meta for a resolved published config (or none). */
export function buildStorefrontThemeHead(input: {
  templateKey: string;
  theme: unknown;
  versionNumber?: number | null;
} | null): StorefrontThemeHead | null {
  if (!input) return null;
  const { tokens } = resolveStorefrontThemeTokens(input.templateKey, input.theme);
  const css = buildStorefrontThemeCss(tokens);
  if (!css) return null;
  return { css, version: input.versionNumber ?? null };
}

function sanitizeNonce(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9+/=_-]{8,200}$/.test(value)
    ? value
    : "";
}

/**
 * Inject the published storefront theme tokens into `<head>` before first
 * paint. Legacy stores (no published version) get nothing injected, so their
 * HTML stays byte-for-byte equivalent apart from this hook.
 */
export function injectStorefrontThemeHtml(
  html: string,
  head: StorefrontThemeHead | null,
  options: { nonce?: string } = {}
): string {
  const clean = stripStorefrontThemeTags(html);
  if (!head) return clean;
  const nonce = sanitizeNonce(options.nonce);
  const versionAttr =
    head.version !== null ? ` data-sf-version="${Number(head.version)}"` : "";
  const nonceAttr = nonce ? ` nonce="${nonce}"` : "";
  const meta = `<meta name="${THEME_META_NAME}" content="1"${versionAttr}>`;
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
    if (!payload) return stripStorefrontThemeTags(html);
    const head = buildStorefrontThemeHead({
      templateKey: payload.templateKey,
      theme: payload.config?.theme ?? {},
      versionNumber: payload.versionNumber ?? null,
    });
    return injectStorefrontThemeHtml(html, head, { nonce: options.nonce });
  } catch (error) {
    console.warn("[storefront-theme] head injection failed:", error);
    return html;
  }
}
