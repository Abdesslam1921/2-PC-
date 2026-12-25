// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { BOOT_PRODUCT_SCRIPT_ID, readBootProduct } from "./productBoot";

function setBoot(content: string | null, attrs: Record<string, string> = {}) {
  document.body.innerHTML = "";
  if (content === null) return;
  const script = document.createElement("script");
  script.id = BOOT_PRODUCT_SCRIPT_ID;
  script.type = attrs.type ?? "application/json";
  script.textContent = content;
  document.body.appendChild(script);
}

const valid = {
  id: 5,
  title: "حقيبة",
  images: [],
  variants: [],
  offers: [],
};

describe("readBootProduct", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("returns the payload for the exact current product id", () => {
    setBoot(JSON.stringify(valid));
    expect(readBootProduct(5)?.title).toBe("حقيبة");
  });

  it("rejects another product id, malformed JSON, wrong type and incomplete payloads", () => {
    setBoot(JSON.stringify(valid));
    expect(readBootProduct(6)).toBeNull();

    setBoot("{not-json");
    expect(readBootProduct(5)).toBeNull();

    setBoot("null", { type: "text/javascript" });
    expect(readBootProduct(5)).toBeNull();

    setBoot(JSON.stringify({ ...valid, images: null }));
    expect(readBootProduct(5)).toBeNull();
  });

  it("returns null when no boot payload exists", () => {
    setBoot(null);
    expect(readBootProduct(5)).toBeNull();
  });
});
