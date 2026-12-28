import { describe, expect, it } from "vitest";
import {
  applyStorefrontThemeToHtml,
  buildStorefrontThemeHead,
  injectStorefrontThemeHtml,
  isThemedStorefrontHtmlPath,
  stripStorefrontThemeTags,
} from "./storefrontThemeHtml";
import { DEFAULT_MODERN_CONFIG } from "../shared/storefront/storefrontConfig";

const html =
  '<!doctype html><html lang="ar" dir="rtl"><head><title>x</title></head><body><div id="root"></div></body></html>';

const req = (path: string, method = "GET") =>
  ({ method, url: path, originalUrl: path }) as any;

const modernPayload = {
  templateKey: "modern",
  versionNumber: 3,
  config: { theme: {} },
};

describe("storefront <head> theme injection", () => {
  it("injects scoped CSS variables + meta for a published storefront", async () => {
    const out = await applyStorefrontThemeToHtml(
      req("/p/12"),
      html,
      { id: 7, name: "Store" },
      { resolve: async () => modernPayload }
    );
    expect(out).toContain(
      '<meta name="sf-theme-active" content="1" data-sf-version="3" data-sf-template="modern">'
    );
    expect(out).toContain('<style id="sf-theme-tokens" data-sf-version="3">');
    expect(out).toContain("[data-sf-root][data-sf-root]{");
    expect(out).toContain("--sf-color-primary:#0F766E");
    expect(out).toContain("--sf-font-heading:");
    expect(out).toContain("Rubik");
  });

  it("injects data-sf-template and default tokens for showcase template", async () => {
    const out = await applyStorefrontThemeToHtml(
      req("/p/12"),
      html,
      { id: 7, name: "Store" },
      {
        resolve: async () => ({
          templateKey: "showcase",
          config: {},
          versionNumber: 1,
        }),
      }
    );
    expect(out).toContain(
      '<meta name="sf-theme-active" content="1" data-sf-version="1" data-sf-template="showcase">'
    );
    expect(out).toContain("--sf-color-primary:#0F5C54");
    expect(out).toContain("--sf-color-accent:#0F5C54");
  });

  it("injects derived red hover/foreground for a customized theme", async () => {
    const out = await applyStorefrontThemeToHtml(
      req("/p/12"),
      html,
      { id: 7, name: "Store" },
      {
        resolve: async () => ({
          templateKey: "modern",
          versionNumber: 4,
          config: { theme: { colors: { "--sf-color-primary": "#DC2626" } } },
        }),
      }
    );
    expect(out).toContain("--sf-color-primary:#DC2626");
    expect(out).toContain("--sf-color-primary-hover:#B01E1E");
    expect(out).toContain("--sf-color-primary-foreground:#FFFFFF");
  });

  it("injects Modern fallback tokens when the store has no published version", async () => {
    const out = await applyStorefrontThemeToHtml(
      req("/p/12"),
      html,
      { id: 7, name: "Store" },
      { resolve: async () => null }
    );
    expect(out).toContain(
      '<meta name="sf-theme-active" content="1" data-sf-template="modern">'
    );
    expect(out).toContain('<style id="sf-theme-tokens">');
    expect(out).toContain("--sf-color-primary:#0F766E");
    expect(out).not.toContain("data-sf-version");
  });

  it("never injects on dashboard or editor routes", async () => {
    for (const path of [
      "/dashboard",
      "/products",
      "/store/editor",
      "/store/builder",
      "/store/theme",
      "/login",
    ]) {
      const out = await applyStorefrontThemeToHtml(
        req(path),
        html,
        { id: 7, name: "Store" },
        { resolve: async () => modernPayload }
      );
      expect(out, path).not.toContain("sf-theme-tokens");
    }
  });

  it("covers all customer storefront routes", () => {
    for (const path of [
      "/",
      "/store",
      "/p/1",
      "/b/pack",
      "/store/category/bags",
      "/store/cart",
      "/store/checkout",
      "/store/privacy",
      "/store/terms",
      "/store/returns",
    ]) {
      expect(isThemedStorefrontHtmlPath(path), path).toBe(true);
    }
  });

  it("is idempotent on repeated injection and supports CSP nonce", () => {
    const head = buildStorefrontThemeHead({
      templateKey: "modern",
      theme: {},
      versionNumber: 2,
    });
    const once = injectStorefrontThemeHtml(html, head, { nonce: "abc12345" });
    const twice = injectStorefrontThemeHtml(once, head, { nonce: "abc12345" });
    expect(twice.match(/id="sf-theme-tokens"/g)).toHaveLength(1);
    expect(twice.match(/name="sf-theme-active"/g)).toHaveLength(1);
    expect(twice).toContain('nonce="abc12345"');
    expect(stripStorefrontThemeTags(twice)).not.toContain("sf-theme");
  });

  it("sanitizes unsafe nonce and templateKey values", () => {
    const head = buildStorefrontThemeHead({
      templateKey: '"><script>alert(1)</script>',
      theme: {},
    });
    expect(head.templateKey).toBe("modern");
    const out = injectStorefrontThemeHtml(html, head, {
      nonce: '"><script>alert(1)</script>',
    });
    expect(out).not.toContain("<script>");
  });

  it("safe fallback: resolver failure leaves HTML usable", async () => {
    const out = await applyStorefrontThemeToHtml(
      req("/p/12"),
      html,
      { id: 7, name: "Store" },
      {
        resolve: async () => {
          throw new Error("db down");
        },
      }
    );
    expect(out).toBe(html);
  });

  it("sanitizes unsafe token values from corrupted config", () => {
    const head = buildStorefrontThemeHead({
      templateKey: "modern",
      theme: {
        colors: { "--sf-color-primary": "red;}<script>alert(1)</script>" },
      },
    });
    expect(head?.css ?? "").not.toContain("<script>");
    expect(head?.css ?? "").not.toContain("red;}");
  });

  it("default modern config builds a valid head", () => {
    const head = buildStorefrontThemeHead({
      templateKey: DEFAULT_MODERN_CONFIG.templateKey,
      theme: DEFAULT_MODERN_CONFIG.theme,
      versionNumber: 1,
    });
    expect(head?.css).toContain("--sf-color-primary:#0F766E");
  });
});
