import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("builder dictionary reuse and parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/editor.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/editor.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/editor.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers builder and theme editor keys", () => {
    for (const k of [
      "ed.builder.title",
      "ed.builder.conflict",
      "ed.builder.historyTitle",
      "ed.builder.dragReorderAria",
      "ed.themeEditor.title",
      "ed.themeEditor.unimplemented",
      "ed.themeEditor.boldNote",
      "ed.themeEditor.conflict",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("builder files text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  const files = [
    "client/src/storefront/builder/BuilderPage.tsx",
    "client/src/storefront/builder/BuilderSectionWrapper.tsx",
    "client/src/storefront/builder/ThemeEditorPage.tsx",
  ];

  for (const path of files) {
    it(`${path} has no hardcoded Arabic UI text`, () => {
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

    it(`${path} has no physical margin or text alignment classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
    });
  }

  it("keeps the storefront preview canvases in the customer direction only", () => {
    for (const path of [
      "client/src/storefront/builder/BuilderPage.tsx",
      "client/src/storefront/builder/ThemeEditorPage.tsx",
    ]) {
      const src = read(path);
      const rtlLines = src.split("\n").filter(line => line.includes('dir="rtl"'));
      expect(rtlLines).toHaveLength(1);
      expect(src).toMatch(/data-sf-root\s+dir="rtl"/);
    }
  });

  it("reuses editor label helpers and locale formatting", () => {
    const page = read("client/src/storefront/builder/BuilderPage.tsx");
    expect(page).toContain("editorLabel(t,");
    expect(page).toContain("localeToTag(locale)");
    expect(read("client/src/storefront/builder/BuilderSectionWrapper.tsx")).toContain(
      "editorLabel(t, label)"
    );
  });
});
