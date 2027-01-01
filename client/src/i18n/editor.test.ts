import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("editor dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/editor.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/editor.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/editor.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers color field, content panel, banner, settings dialog, page, draft and theme", () => {
    for (const k of [
      "ed.color.default",
      "ed.content.title",
      "ed.health.text",
      "ed.settings.defaultTemplate",
      "ed.page.publish",
      "ed.draft.published",
      "ed.theme.cat.colors",
      "ed.section.hero",
      "ed.lbl.groupBg",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("editor files text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  const files = [
    "client/src/storefront/editor/ColorField.tsx",
    "client/src/storefront/editor/ContentPanel.tsx",
    "client/src/storefront/editor/PublishedHealthBanner.tsx",
    "client/src/storefront/editor/SectionSettingsDialog.tsx",
    "client/src/storefront/editor/StoreEditorPage.tsx",
    "client/src/storefront/editor/ThemePanel.tsx",
    "client/src/storefront/editor/useStoreDraft.ts",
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

  it("keeps the storefront preview canvas in the customer direction only", () => {
    const page = read("client/src/storefront/editor/StoreEditorPage.tsx");
    const rtlLines = page.split("\n").filter(line => line.includes('dir="rtl"'));
    expect(rtlLines).toHaveLength(1);
    expect(rtlLines[0]).toContain("data-sf-root");
  });

  it("maps shared editor labels to dictionary keys", () => {
    const helper = read("client/src/i18n/editorLabels.ts");
    expect(helper).toContain("ed.lbl.");
    expect(helper).toContain("ed.section.");
    expect(helper).toContain("export function editorLabel");
  });
});
