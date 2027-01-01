import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("appearance dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/appearance.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/appearance.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/appearance.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers store creation, templates center and AI template", () => {
    for (const k of [
      "sc.title",
      "sc.schema.nameMin",
      "sc.template.nordic",
      "tp.title",
      "tp.hint.showcase",
      "tp.label.showcase",
      "ta.title",
      "ta.section.featured_products",
      "ta.saveActivate",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("appearance pages text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  for (const path of [
    "client/src/pages/StoreCreate.tsx",
    "client/src/pages/TemplateAi.tsx",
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
      expect(offenders).toEqual([]);
    });

    it(`${path} has no fixed direction or physical classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/dir="rtl"/);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
    });
  }

  it("Templates has no hardcoded Arabic UI text and only keeps the storefront preview direction", () => {
    const src = read("client/src/pages/Templates.tsx");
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
    const dirLines = src
      .split("\n")
      .filter(line => line.includes('dir="rtl"'));
    expect(dirLines).toHaveLength(1);
    expect(src).toMatch(/function LiveTemplatePreview[\s\S]*?dir="rtl"/);
  });

  it("Templates has no physical margin or text alignment classes", () => {
    const src = read("client/src/pages/Templates.tsx");
    expect(src).not.toMatch(/\bml-\d/);
    expect(src).not.toMatch(/\bmr-\d/);
    expect(src).not.toMatch(/\bpl-\d/);
    expect(src).not.toMatch(/\bpr-\d/);
    expect(src).not.toMatch(/text-right|text-left/);
  });
});
