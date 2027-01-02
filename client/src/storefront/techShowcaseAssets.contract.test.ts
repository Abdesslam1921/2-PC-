import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_TECH_SHOWCASE_CONFIG } from "@shared/storefront/storefrontConfig";
import {
  TECH_DEMO_ASSET_PREFIX,
  TECH_DEMO_CATEGORIES,
  TECH_DEMO_HERO_SLIDES,
  TECH_DEMO_PRODUCTS,
  TECH_DEMO_PROMO_IMAGE,
} from "./techShowcase/demoData";

const PUBLIC_ROOT = path.resolve(process.cwd(), "client/public");

function assertPublicAssetExists(assetPath: string) {
  expect(assetPath, "asset path should start with tech-showcase prefix").toMatch(
    new RegExp(`^${TECH_DEMO_ASSET_PREFIX}.+\\.webp$`)
  );
  const fullPath = path.join(PUBLIC_ROOT, assetPath.replace(/^\/+/, ""));
  expect(fs.existsSync(fullPath), `missing asset on disk: ${fullPath}`).toBe(
    true
  );
  const stat = fs.statSync(fullPath);
  expect(stat.size, `empty asset on disk: ${fullPath}`).toBeGreaterThan(0);
}

describe("tech-showcase demo assets contract", () => {
  it("has all 17 referenced /demo/tech-showcase/*.webp assets present and non-empty on disk", () => {
    const used = new Set<string>();

    const heroSection = DEFAULT_TECH_SHOWCASE_CONFIG.sections.find(
      s => s.type === "hero"
    );
    expect(heroSection?.items?.length).toBeGreaterThanOrEqual(3);
    for (const slide of heroSection?.items ?? []) {
      const desktop = String(slide.imageUrl ?? "");
      const mobile = String(slide.mobileImageUrl ?? "");
      expect(desktop).toBeTruthy();
      expect(mobile).toBeTruthy();
      expect(desktop).not.toBe(mobile);
      assertPublicAssetExists(desktop);
      assertPublicAssetExists(mobile);
      used.add(desktop);
      used.add(mobile);
    }

    for (const slide of TECH_DEMO_HERO_SLIDES) {
      expect(slide.imageUrl).not.toBe(slide.mobileImageUrl);
      assertPublicAssetExists(slide.imageUrl);
      assertPublicAssetExists(slide.mobileImageUrl);
      used.add(slide.imageUrl);
      used.add(slide.mobileImageUrl);
    }

    const promoSection = DEFAULT_TECH_SHOWCASE_CONFIG.sections.find(
      s => s.type === "promo"
    );
    const promoUrl = String(promoSection?.settings?.imageUrl ?? "");
    expect(promoUrl).toBe(TECH_DEMO_PROMO_IMAGE);
    assertPublicAssetExists(TECH_DEMO_PROMO_IMAGE);
    used.add(TECH_DEMO_PROMO_IMAGE);

    expect(TECH_DEMO_CATEGORIES).toHaveLength(4);
    for (const category of TECH_DEMO_CATEGORIES) {
      expect(
        category.imageUrl,
        `category ${category.id} must have a real imageUrl`
      ).toBeTruthy();
      assertPublicAssetExists(category.imageUrl!);
      used.add(category.imageUrl!);
    }

    expect(TECH_DEMO_PRODUCTS).toHaveLength(6);
    for (const product of TECH_DEMO_PRODUCTS) {
      expect(
        product.images.length,
        `product ${product.slug} must have at least one image`
      ).toBeGreaterThan(0);
      for (const img of product.images) {
        assertPublicAssetExists(img.url);
        used.add(img.url);
      }
    }

    // 6 hero (3 desktop + 3 mobile) + 1 promo + 4 categories + 6 products = 17 unique assets
    expect(used.size).toBe(17);
  });
});
