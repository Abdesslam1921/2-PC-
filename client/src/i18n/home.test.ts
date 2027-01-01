import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("home dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/home.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/home.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/home.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("has the expected overview keys", () => {
    for (const k of [
      "home.title",
      "home.greeting.morning",
      "home.greeting.evening",
      "home.stats.sales.label",
      "home.stats.orders.label",
      "home.stats.customers.label",
      "home.stats.products.label",
      "home.sales.title",
      "home.steps.title",
      "home.recent.title",
      "home.abandoned.title",
      "home.footer.caption",
      "home.notice",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });

  it("keeps Arabic values literal in the ar dictionary", () => {
    const arSrc = read("client/src/i18n/dictionaries/home.ar.ts");
    expect(arSrc).toContain("'نظرة عامة على الحساب'");
    expect(arSrc).toContain("'مبيعات هذا الشهر'");
  });
});
