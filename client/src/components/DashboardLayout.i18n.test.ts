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
const chromeCss = readFileSync(
  "client/src/styles/dashboard-chrome.css",
  "utf8"
);
const switcherSource = readFileSync(
  "client/src/i18n/LanguageSwitcher.tsx",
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

  it("flips the sidebar and sheet with the active language", () => {
    // No physical right-fix of the sidebar or its content compensation.
    expect(layout).not.toContain("right-0");
    expect(layout).not.toContain("mr-[232px]");
    expect(layout).not.toContain("left-3");
    expect(layout).not.toContain("left-2");
    expect(layout).not.toContain("border-l");
    // Logical equivalents are present instead.
    expect(layout).toContain("start-0");
    expect(layout).toContain("ms-[232px]");
    expect(layout).toContain("border-e");
    expect(layout).toContain("end-3");
    expect(layout).toContain("end-2");
    // The mobile sheet opens from the start side per locale, not a fixed side.
    expect(layout).toContain('side={locale === "ar" ? "right" : "left"}');
    expect(layout).toContain("const { t, locale } = useLanguage();");
  });

  it("mounts the LanguageSwitcher in the header", () => {
    expect(layout).toContain("LanguageSwitcher");
    expect(layout).toContain("shell.dash.header.openMenu");
  });

  describe("sidebar width compensation", () => {
    it("uses a single logical offset and no physical right margin", () => {
      expect(layout).not.toMatch(/mr-\[?232|margin-right|pr-\[?232/);
      expect(layout).toContain("lg:ms-[232px]");
      // The leftover physical margin-right on the content wrapper must be gone.
      expect(chromeCss).not.toMatch(/margin-right:\s*var\(--dash-sidebar\)/);
      expect(chromeCss).not.toMatch(/border-left-color/);
    });
  });

  describe("language switcher placement", () => {
    it("renders the compact switcher in the end group after the bell", () => {
      expect(layout).toContain("<LanguageSwitcher compact");
      const bellIdx = layout.indexOf("shell.dash.header.notifications");
      const switcherIdx = layout.indexOf("<LanguageSwitcher compact");
      expect(switcherIdx).toBeGreaterThan(bellIdx);
      // It must not sit in the start cluster before the create-store action.
      expect(switcherIdx).toBeGreaterThan(
        layout.indexOf("shell.dash.header.createStore")
      );
    });

    it("compact switcher uses a globe icon, full-name options, and no arrow", () => {
      expect(switcherSource).toContain("Globe");
      expect(switcherSource).toContain("DropdownMenu");
      expect(switcherSource).toContain("العربية");
      expect(switcherSource).toContain("English");
      expect(switcherSource).toContain("Français");
      expect(switcherSource).not.toMatch(/ChevronDown/);
    });
  });
});