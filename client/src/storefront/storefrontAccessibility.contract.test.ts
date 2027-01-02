import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const OLD_PAGE_FILES = [
  "client/src/components/CheckoutUpsellPopup.tsx",
  "client/src/components/DigitalOrderForm.tsx",
  "client/src/components/DirectCodOrderForm.tsx",
  "client/src/components/SharkCodExitPopup.tsx",
  "client/src/components/StoreFooter.tsx",
  "client/src/components/StoreHeader.tsx",
  "client/src/pages/BundleLanding.tsx",
  "client/src/pages/CartView.tsx",
  "client/src/pages/Checkout.tsx",
  "client/src/pages/ProductLanding.tsx",
];

describe("storefront inner-page contrast fallbacks", () => {
  it("no longer ships low-contrast legacy gray/warm fallbacks", () => {
    for (const file of OLD_PAGE_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/#9AA49E/i);
      expect(source, file).not.toMatch(/#8A938D/i);
      expect(source, file).not.toMatch(/#A7AFA9/i);
      expect(source, file).not.toMatch(/var\(--warm\)(?!-soft)/);
    }
  });

  it("keeps the global warm token at an AA-accessible value", () => {
    const css = readFileSync("client/src/index.css", "utf8");
    expect(css).toMatch(/--warm:\s*#b45309/i);
    expect(css).not.toMatch(/--warm:\s*#de7c2a/i);
  });

  it("gives template add-to-cart buttons a 44px touch target", () => {
    const files = [
      "client/src/storefront/ModernStorefront.tsx",
      "client/src/storefront/MinimalStorefront.tsx",
      "client/src/storefront/BoldStorefront.tsx",
      "client/src/storefront/BoutiqueStorefront.tsx",
      "client/src/storefront/showcase/ShowcaseProductCard.tsx",
      "client/src/storefront/luxuryMinimal/LuxuryMinimalProductCard.tsx",
      "client/src/storefront/athleticEditorial/AthleticEditorialProductCard.tsx",
      "client/src/storefront/techShowcase/TechShowcaseProductCard.tsx",
      "client/src/storefront/OfferSection.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("min-h-11");
    }
  });
});
