/* @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  FooterHelp,
  FooterInlineLinks,
  FooterSocial,
  FooterStoreLinks,
} from "./FooterExtras";

const footer = {
  productsHref: "#products",
  offersHref: "#offers",
  categoriesHref: "#categories",
  facebook: "https://facebook.com/x",
  instagram: "https://instagram.com/x",
  whatsapp: "0550000000",
  phone: "0550000001",
  trackOrder: "اتصل بنا",
  returns: "خلال 7 أيام",
} as never;

function expectAnchorsTappable(root: HTMLElement) {
  const anchors = Array.from(root.querySelectorAll("a"));
  expect(anchors.length).toBeGreaterThan(0);
  for (const anchor of anchors) {
    expect(anchor.className).toContain("min-h-11");
  }
}

describe("storefront footer links touch targets", () => {
  afterEach(() => cleanup());

  it("gives every footer link at least a 44px touch target", () => {
    const { container } = render(
      <div>
        <FooterStoreLinks footer={footer} />
        <FooterHelp footer={footer} />
        <FooterSocial footer={footer} />
        <FooterInlineLinks footer={footer} />
      </div>
    );
    expectAnchorsTappable(container);
    expect(container.querySelectorAll("a").length).toBeGreaterThanOrEqual(8);
    for (const path of ["/store/privacy", "/store/terms", "/store/returns"]) {
      expect(container.querySelector(`a[href="${path}"]`)).toBeTruthy();
    }
  });
});
