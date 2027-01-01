import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("customers dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/customers.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/customers.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/customers.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers page, empty state and notices", () => {
    for (const k of [
      "customers.title",
      "customers.export",
      "customers.empty.title",
      "customers.empty.description",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("customers page integrity", () => {
  const src = read("client/src/pages/Customers.tsx");
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

  it("has no hardcoded Arabic UI text", () => {
    const offenders = src
      .split("\n")
      .map((line, i) => ({ n: i + 1, line }))
      .filter(({ line }) => ARABIC.test(line) && !line.trim().startsWith("//"))
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(offenders).toEqual([]);
  });

  it("has no fixed direction or physical margins", () => {
    expect(src).not.toMatch(/dir="rtl"/);
    expect(src).not.toMatch(/\bml-\d/);
    expect(src).not.toMatch(/\bmr-\d/);
    expect(src).not.toMatch(/\bpl-\d/);
    expect(src).not.toMatch(/\bpr-\d/);
    expect(src).not.toMatch(/text-right|text-left/);
  });

  it("uses the i18n hook", () => {
    expect(src).toContain("useLanguage()");
  });
});
