import { describe, expect, it } from "vitest";
import {
  applyThemeColorChange,
  buildStorefrontThemeCss,
  contrastRatio,
  derivePrimaryForeground,
  derivePrimaryHover,
  resolveStorefrontTokens,
} from "@shared/storefront/themeResolve";
import { STOREFRONT_TEMPLATE_KEYS } from "@shared/storefront/storefrontConfig";

const RUBIK = "Rubik";

describe("template default tokens (fonts + button contrast)", () => {
  it("declares Rubik heading/body/price fonts for every template", () => {
    for (const key of STOREFRONT_TEMPLATE_KEYS) {
      const tokens = resolveStorefrontTokens(key, {});
      for (const token of [
        "--sf-font-heading",
        "--sf-font-body",
        "--sf-font-price",
      ]) {
        expect(tokens[token], `${key} ${token}`).toContain(RUBIK);
      }
    }
  });

  it("keeps AA contrast for button text above primary in all four templates", () => {
    for (const key of STOREFRONT_TEMPLATE_KEYS) {
      const tokens = resolveStorefrontTokens(key, {});
      const ratio = contrastRatio(
        tokens["--sf-color-primary-foreground"],
        tokens["--sf-color-primary"]
      );
      expect(ratio, key).not.toBeNull();
      expect(ratio!, key).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("derived primary hover/foreground", () => {
  it("derives hover by darkening the primary color", () => {
    expect(derivePrimaryHover("#DC2626")).toBe("#B01E1E");
    expect(derivePrimaryHover("#0F766E")).toBe("#0C5E58");
    expect(derivePrimaryHover("not-a-color")).toBeNull();
  });

  it("chooses black or white text by luminance (AA)", () => {
    expect(derivePrimaryForeground("#DC2626")).toBe("#FFFFFF");
    expect(derivePrimaryForeground("#F5B13D")).toBe("#000000");
    const ratio = contrastRatio(
      derivePrimaryForeground("#F5B13D")!,
      "#F5B13D"
    );
    expect(ratio!).toBeGreaterThanOrEqual(4.5);
  });

  it("applies derived hover/foreground when only primary is customized", () => {
    const tokens = resolveStorefrontTokens("modern", {
      colors: { "--sf-color-primary": "#DC2626" },
    });
    expect(tokens["--sf-color-primary"]).toBe("#DC2626");
    expect(tokens["--sf-color-primary-hover"]).toBe("#B01E1E");
    expect(tokens["--sf-color-primary-foreground"]).toBe("#FFFFFF");
    const ratio = contrastRatio(
      tokens["--sf-color-primary-foreground"],
      tokens["--sf-color-primary"]
    );
    expect(ratio!).toBeGreaterThanOrEqual(4.5);
  });

  it("respects explicit merchant hover and foreground overrides", () => {
    const tokens = resolveStorefrontTokens("modern", {
      colors: {
        "--sf-color-primary": "#DC2626",
        "--sf-color-primary-hover": "#991B1B",
        "--sf-color-primary-foreground": "#000000",
      },
    });
    expect(tokens["--sf-color-primary-hover"]).toBe("#991B1B");
    expect(tokens["--sf-color-primary-foreground"]).toBe("#000000");
  });

  it("editor change auto-derives hover and preserves a manual hover", () => {
    const auto = applyThemeColorChange({}, "--sf-color-primary", "#DC2626");
    expect(auto["--sf-color-primary-hover"]).toBe("#B01E1E");
    const reDerived = applyThemeColorChange(
      auto,
      "--sf-color-primary",
      "#2563EB"
    );
    expect(reDerived["--sf-color-primary-hover"]).toBe(
      derivePrimaryHover("#2563EB")
    );
    const manual = applyThemeColorChange(
      { "--sf-color-primary": "#DC2626", "--sf-color-primary-hover": "#7F1D1D" },
      "--sf-color-primary",
      "#2563EB"
    );
    expect(manual["--sf-color-primary-hover"]).toBe("#7F1D1D");
  });
});

describe("CSS serialization safety", () => {
  it("emits only safe canonical tokens", () => {
    const css = buildStorefrontThemeCss({
      "--sf-color-primary": "#DC2626",
      "--sf-color-text": "red;background:url(x)",
      "--sf-font-heading": '"Rubik", sans-serif',
      "bad-key": "#000",
      "--sf-color-accent": "<script>",
    });
    expect(css).toContain("--sf-color-primary:#DC2626");
    expect(css).toContain("--sf-font-heading");
    expect(css).not.toContain("url(");
    expect(css).not.toContain("<script>");
    expect(css).not.toContain("bad-key");
  });
});
