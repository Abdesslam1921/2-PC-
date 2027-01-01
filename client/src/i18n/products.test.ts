import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("products dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/products.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/products.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/products.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers catalog, form, costs, delivery and edit keys", () => {
    for (const k of [
      "products.title.all",
      "products.tabs.all",
      "products.delete.title",
      "products.form.title.label",
      "products.variant.col.variant",
      "products.costs.title",
      "products.delivery.title",
      "products.status.sectionTitle",
      "products.create.save",
      "products.edit.save",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("products pages text and direction integrity", () => {
  const files: Array<{ path: string; allowed: RegExp[] }> = [
    { path: "client/src/pages/Products.tsx", allowed: [] },
    {
      path: "client/src/pages/ProductCreate.tsx",
      allowed: [
        /initialColors/,
        /productType:/,
        /الخيار الافتراضي/,
      ],
    },
    { path: "client/src/pages/ProductEdit.tsx", allowed: [] },
  ];
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

  for (const { path, allowed } of files) {
    it(`${path} has no hardcoded Arabic UI text outside data sentinels`, () => {
      const offenders = read(path)
        .split("\n")
        .map((line, i) => ({ n: i + 1, line }))
        .filter(
          ({ line }) =>
            ARABIC.test(line) &&
            !line.trim().startsWith("//") &&
            !line.trim().startsWith("*") &&
            !allowed.some(rx => rx.test(line))
        )
        .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
      expect(offenders, `Arabic left in ${path}:\n${offenders.join("\n")}`).toEqual(
        []
      );
    });

    it(`${path} has no fixed direction or physical margin classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/dir="rtl"/);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right/);
      expect(src).not.toMatch(/text-left/);
    });
  }

  it("localizes dates, prices, numbers and isolates them with bdi", () => {
    const products = read("client/src/pages/Products.tsx");
    expect(products).toContain("localeToTag(locale)");
    expect(products).toContain("formatCreatedAt(product.createdAt, numberLocale)");
    expect(products).toContain('<bdi dir="ltr">');
    expect(products).toContain("formatNumber(locale");
    expect(read("client/src/pages/ProductCreate.tsx")).toContain(
      "localeToTag(locale)"
    );
    expect(read("client/src/pages/ProductEdit.tsx")).toContain(
      "localeToTag(locale)"
    );
  });
});
