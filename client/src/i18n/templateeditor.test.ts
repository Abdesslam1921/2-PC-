import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("template editor dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/templateeditor.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/templateeditor.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/templateeditor.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers hero slides, categories, section order and quick editor page", () => {
    for (const k of [
      "te.uploadError",
      "te.addSlide",
      "te.addCategory",
      "te.orderHint",
      "te.dragSectionAria",
      "te.themeAndColors",
      "te.conflict",
      "te.panel.promo",
      "te.viewport.mobile",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("template editor files text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  const files: Array<{ path: string; allowed: RegExp[] }> = [
    { path: "client/src/storefront/template-editor/CategoryImagesEditor.tsx", allowed: [/name: "فئة جديدة"/] },
    { path: "client/src/storefront/template-editor/HeroSlidesEditor.tsx", allowed: [/name: "شريحة جديدة"/, /ctaLabel: "تسوّق الآن"/] },
    { path: "client/src/storefront/template-editor/SectionsOrderEditor.tsx", allowed: [] },
    { path: "client/src/storefront/template-editor/TemplateQuickEditorPage.tsx", allowed: [] },
  ];

  for (const { path, allowed } of files) {
    it(`${path} has no hardcoded Arabic UI text outside customer data defaults`, () => {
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
      expect(offenders).toEqual([]);
    });

    it(`${path} has no physical margin or text alignment classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
    });
  }

  it("keeps the customer preview containers in the customer direction only", () => {
    const page = read("client/src/storefront/template-editor/TemplateQuickEditorPage.tsx");
    const rtlLines = page.split("\n").filter(line => line.includes('dir="rtl"'));
    expect(rtlLines).toHaveLength(2);
    expect(page).toMatch(/data-sf-root dir="rtl"/);
    expect(page).toContain('dir: "rtl"');
    expect(read("client/src/storefront/template-editor/CategoryImagesEditor.tsx")).not.toMatch(
      /dir="rtl"/
    );
  });

  it("reuses editor label helpers and keeps technical URL fields ltr", () => {
    const hero = read("client/src/storefront/template-editor/HeroSlidesEditor.tsx");
    expect(hero).toContain("ed.lbl.mainTitle");
    expect(hero).toContain('dir="ltr"');
    const order = read(
      "client/src/storefront/template-editor/SectionsOrderEditor.tsx"
    );
    expect(order).toContain("editorLabel(t,");
  });
});
