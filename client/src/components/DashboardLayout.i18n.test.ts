import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Direct-text guard for the dashboard shell: every user-visible string must be
 * rendered through the i18n `t()` lookup, not hardcoded as a literal in
 * DashboardLayout.tsx. Arabic words of 2+ letters are treated as translatable
 * text; a single-glyph avatar fallback (e.g. "ع") is allowed.
 */
const layout = readFileSync(
  "client/src/components/DashboardLayout.tsx",
  "utf8"
);

const arabicWords = layout.match(/[\u0600-\u06FF][\u0600-\u06FF]{1,}/g) ?? [];

describe("DashboardLayout direct-text scan", () => {
  it("contains no untranslated Arabic text (everything goes through t())", () => {
    expect(
      arabicWords,
      `نص مباشر غير مترجم في الهيكل: ${arabicWords.join(" | ")}`
    ).toEqual([]);
  });

  it("contains no leftover English UI literals", () => {
    for (const literal of [
      "Call Center",
      "Profitability Engine",
      "AI Media Buying",
      "Upsell",
      "Connecteurs",
    ]) {
      expect(layout, `نص مباشر في الهيكل: ${literal}`).not.toContain(literal);
    }
  });

  it("follows direction with logical classes and no hardcoded rtl", () => {
    expect(layout).not.toMatch(/dir="rtl"/);
    expect(layout).not.toContain("text-right");
    expect(layout).not.toContain("ml-2");
    expect(layout).toContain("text-start");
    expect(layout).toContain("ms-2");
    expect(layout).toContain("end-0");
  });

  it("mounts the LanguageSwitcher in the header", () => {
    expect(layout).toContain("LanguageSwitcher");
    expect(layout).toContain("shell.dash.header.openMenu");
  });
});