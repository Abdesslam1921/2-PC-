import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("categories dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/categories.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/categories.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/categories.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers list, dialog and products-picker keys", () => {
    for (const k of [
      "categories.title",
      "categories.add",
      "categories.dialog.editTitle",
      "categories.field.name",
      "categories.products.title",
      "categories.products.save",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("categories page integrity", () => {
  const src = read("client/src/pages/Categories.tsx");
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

  it("has no hardcoded Arabic UI text outside comments", () => {
    const offenders = src
      .split("\n")
      .map((line, i) => ({ n: i + 1, line }))
      .filter(
        ({ line }) =>
          ARABIC.test(line) &&
          !line.trim().startsWith("//") &&
          !line.trim().startsWith("*")
      )
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(offenders).toEqual([]);
  });

  it("has no fixed root direction or physical layout classes", () => {
    expect(src).not.toMatch(/dir="rtl"/);
    expect(src).not.toMatch(/\bml-\d/);
    expect(src).not.toMatch(/\bmr-\d/);
    expect(src).not.toMatch(/\bpl-\d/);
    expect(src).not.toMatch(/\bpr-\d/);
    expect(src).not.toMatch(/text-right/);
    expect(src).not.toMatch(/text-left/);
  });

  it("uses the i18n hook and localized numbers", () => {
    expect(src).toContain("useLanguage()");
    expect(src).toContain("formatNumber(locale");
  });
});
