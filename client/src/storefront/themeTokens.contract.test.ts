import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TEMPLATE_DEFAULT_TOKENS } from "@/storefront/themeDefaults";

function source(relativePath: string) {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8"
  );
}

/**
 * Every editable Theme Editor color must actually reach the rendered
 * template. Before this contract, most templates hardcoded their colors, so
 * changing a token in the Theme Editor only recolored text.
 */
const EDITABLE_COLOR_TOKENS = [
  "--sf-color-primary,",
  "--sf-color-primary-hover",
  "--sf-color-background",
  "--sf-color-surface,",
  "--sf-color-text,",
  "--sf-color-text-muted",
  "--sf-color-accent",
] as const;

const TEMPLATES: Array<{ key: string; files: string[] }> = [
  { key: "modern", files: ["./ModernStorefront.tsx"] },
  { key: "minimal", files: ["./MinimalStorefront.tsx"] },
  { key: "bold", files: ["./BoldStorefront.tsx"] },
  { key: "boutique", files: ["./BoutiqueStorefront.tsx"] },
  {
    key: "showcase",
    files: [
      "./ShowcaseStorefront.tsx",
      "./showcase/ShowcaseHeader.tsx",
      "./showcase/ShowcaseHero.tsx",
      "./showcase/ShowcaseProductCard.tsx",
      "./showcase/ShowcaseSlider.tsx",
      "./showcase/ShowcaseProductGrid.tsx",
      "./showcase/ShowcasePromo.tsx",
      "./showcase/ShowcaseCategories.tsx",
      "./showcase/ShowcaseBenefits.tsx",
      "./showcase/ShowcaseFooter.tsx",
    ],
  },
  {
    key: "luxury-minimal",
    files: [
      "./LuxuryMinimalStorefront.tsx",
      "./luxuryMinimal/LuxuryMinimalHeader.tsx",
      "./luxuryMinimal/LuxuryMinimalHero.tsx",
      "./luxuryMinimal/LuxuryMinimalProductCard.tsx",
      "./luxuryMinimal/LuxuryMinimalProductGrid.tsx",
      "./luxuryMinimal/LuxuryMinimalCategories.tsx",
      "./luxuryMinimal/LuxuryMinimalFooter.tsx",
    ],
  },
  {
    key: "athletic-editorial",
    files: [
      "./AthleticEditorialStorefront.tsx",
      "./athleticEditorial/AthleticEditorialHeader.tsx",
      "./athleticEditorial/AthleticEditorialHero.tsx",
      "./athleticEditorial/AthleticEditorialProductCard.tsx",
      "./athleticEditorial/AthleticEditorialSlider.tsx",
      "./athleticEditorial/AthleticEditorialProductGrid.tsx",
      "./athleticEditorial/AthleticEditorialCategories.tsx",
      "./athleticEditorial/AthleticEditorialFooter.tsx",
    ],
  },
  {
    key: "tech-showcase",
    files: [
      "./TechShowcaseStorefront.tsx",
      "./techShowcase/TechShowcaseHeader.tsx",
      "./techShowcase/TechShowcaseHero.tsx",
      "./techShowcase/TechShowcaseBento.tsx",
      "./techShowcase/TechShowcaseProductCard.tsx",
      "./techShowcase/TechShowcaseSlider.tsx",
      "./techShowcase/TechShowcaseProductGrid.tsx",
      "./techShowcase/TechShowcaseCategories.tsx",
      "./techShowcase/TechShowcaseFooter.tsx",
    ],
  },
];

describe("storefront theme token coverage", () => {
  it.each(TEMPLATES)(
    "$key template consumes every editable color token",
    ({ files }) => {
      const template = files.map(source).join("\n");
      for (const token of EDITABLE_COLOR_TOKENS) {
        expect(template).toContain(`var(${token}`);
      }
    }
  );

  it.each(TEMPLATES)(
    "$key template ships a default for every editable color token",
    ({ key }) => {
      const defaults = TEMPLATE_DEFAULT_TOKENS[key];
      expect(defaults, `missing defaults for ${key}`).toBeTruthy();
      for (const token of EDITABLE_COLOR_TOKENS) {
        const canonical = token.endsWith(",") ? token.slice(0, -1) : token;
        expect(defaults[canonical], `${key} is missing ${canonical}`).toMatch(
          /^#[0-9A-Fa-f]{3,8}$/
        );
      }
    }
  );
});
