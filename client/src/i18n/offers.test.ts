import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("offers dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/offers.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/offers.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/offers.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers offers, upsell, dialogs and digital products", () => {
    for (const k of [
      "offers.title",
      "offers.tab.upsell",
      "offers.dialog.imageNote",
      "offers.manage.save",
      "digital.title",
      "digital.payment.pending",
      "digital.note",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("offers pages text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  for (const path of [
    "client/src/pages/Offers.tsx",
    "client/src/pages/DigitalProducts.tsx",
  ]) {
    it(`${path} has no hardcoded Arabic UI text outside comments`, () => {
      const offenders = read(path)
        .split("\n")
        .map((line, i) => ({ n: i + 1, line }))
        .filter(
          ({ line }) =>
            ARABIC.test(line) &&
            !line.trim().startsWith("//") &&
            !line.trim().startsWith("*")
        )
        .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
      expect(
        offenders,
        `Arabic left in ${path}:\n${offenders.join("\n")}`
      ).toEqual([]);
    });

    it(`${path} has no fixed root direction or physical classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/dir="rtl"/);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
      expect(src).not.toMatch(/rounded-[rl]-xl/);
    });
  }

  it("localizes dates, prices and numbers and isolates them", () => {
    const offers = read("client/src/pages/Offers.tsx");
    const digital = read("client/src/pages/DigitalProducts.tsx");
    expect(offers).toContain("localeToTag(locale)");
    expect(offers).toContain('<bdi dir="ltr"');
    expect(digital).toContain("localeToTag(locale)");
    expect(digital).toContain('<bdi dir="ltr">');
    expect(digital).toContain("formatNumber(locale");
  });
});
