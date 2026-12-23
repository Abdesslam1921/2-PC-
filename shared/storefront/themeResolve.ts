/**
 * Storefront theme resolution shared by the public storefront, previews,
 * inner pages and the server-side `<head>` injector.
 *
 * Precedence: validated merchant theme overrides -> template defaults.
 * Derived values (primary hover + foreground) are filled ONLY when the
 * merchant changed the primary color without overriding them explicitly.
 */

import {
  buildStorefrontTokenOverrides,
} from "./themeRuntime";
import {
  storefrontThemeConfigSchema,
} from "./themeSchema";
import { templateDefaultTokens } from "./themeDefaults";

const UNSAFE_CSS_VALUE = /[;<>{}\\<>]|url\s*\(|expression\s*\(|@import|javascript:/i;
const TOKEN_KEY = /^--sf-[a-z0-9-]+$/;
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const HEX3 = /^#[0-9a-fA-F]{3}$/;

function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  if (HEX6.test(trimmed)) return trimmed;
  if (HEX3.test(trimmed)) {
    return `#${trimmed
      .slice(1)
      .split("")
      .map(ch => ch + ch)
      .join("")}`;
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb
    .map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** WCAG relative luminance of an sRGB hex color. */
export function hexRelativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number | null {
  const fg = hexRelativeLuminance(foreground);
  const bg = hexRelativeLuminance(background);
  if (fg === null || bg === null) return null;
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

/** Automatic hover color derived from the primary color (20% toward black). */
export function derivePrimaryHover(primary: string): string | null {
  const rgb = hexToRgb(primary);
  if (!rgb) return null;
  return rgbToHex(rgb.map(v => v * 0.8) as [number, number, number]);
}

/**
 * Button text color above the primary fill: black or white, whichever has the
 * higher WCAG contrast. Threshold 0.179 is where black and white tie.
 */
export function derivePrimaryForeground(primary: string): string | null {
  const luminance = hexRelativeLuminance(primary);
  if (luminance === null) return null;
  return luminance > 0.179 ? "#000000" : "#FFFFFF";
}

export type ResolvedStorefrontTheme = {
  tokens: Record<string, string>;
  templateKey: string;
};

/**
 * Resolve effective tokens for a template + theme config.
 * Never throws: invalid theme input contributes no overrides.
 */
export function resolveStorefrontThemeTokens(
  templateKey: string,
  theme: unknown
): ResolvedStorefrontTheme {
  const defaults = templateDefaultTokens(templateKey);
  const overrides = buildStorefrontTokenOverrides(theme ?? {});
  const tokens: Record<string, string> = { ...defaults, ...overrides };

  const parsed = storefrontThemeConfigSchema.safeParse(theme ?? {});
  const colors = parsed.success ? (parsed.data.colors ?? {}) : {};
  const primary = colors["--sf-color-primary"];
  if (typeof primary === "string" && primary.trim()) {
    if (!colors["--sf-color-primary-hover"]) {
      const hover = derivePrimaryHover(primary);
      if (hover) tokens["--sf-color-primary-hover"] = hover;
    }
    if (!colors["--sf-color-primary-foreground"]) {
      const foreground = derivePrimaryForeground(primary);
      if (foreground) tokens["--sf-color-primary-foreground"] = foreground;
    }
  }
  return { tokens, templateKey };
}

/** Convenience wrapper returning only the token map. */
export function resolveStorefrontTokens(
  templateKey: string,
  theme: unknown
): Record<string, string> {
  return resolveStorefrontThemeTokens(templateKey, theme).tokens;
}

/**
 * Apply a color edit in the theme editors. Changing the primary color also
 * derives the hover color, unless the merchant already set a manual hover
 * (a value that differs from the previously derived one).
 */
export function applyThemeColorChange(
  colors: Record<string, string>,
  token: string,
  value: string
): Record<string, string> {
  const next: Record<string, string> = { ...colors };
  if (!value) delete next[token];
  else next[token] = value;

  if (token === "--sf-color-primary") {
    const previousPrimary = colors["--sf-color-primary"];
    const previousHover = colors["--sf-color-primary-hover"];
    const previousDerived = previousPrimary
      ? derivePrimaryHover(previousPrimary)
      : null;
    const manualHover =
      Boolean(previousHover) && previousHover !== previousDerived;
    if (!manualHover) {
      if (!value) delete next["--sf-color-primary-hover"];
      else {
        const derived = derivePrimaryHover(value);
        if (derived) next["--sf-color-primary-hover"] = derived;
      }
    }
  }
  return next;
}

/**
 * Serialize validated tokens into a scoped `[data-sf-root]` CSS block.
 * Only canonical `--sf-*` keys and safe CSS values are emitted.
 */
export function buildStorefrontThemeCss(tokens: Record<string, string>): string {
  const declarations: string[] = [];
  for (const [key, raw] of Object.entries(tokens)) {
    if (!TOKEN_KEY.test(key)) continue;
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value || UNSAFE_CSS_VALUE.test(value) || UNSAFE_CSS_VALUE.test(key)) {
      continue;
    }
    declarations.push(`${key}:${value}`);
  }
  if (!declarations.length) return "";
  // Double the attribute selector so server-injected tokens always win over
  // the base `[data-sf-root]` token bridge, regardless of stylesheet order.
  return `[data-sf-root][data-sf-root]{${declarations.join(";")}}`;
}
