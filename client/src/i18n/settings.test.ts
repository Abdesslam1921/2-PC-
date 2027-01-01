import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("settings dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/settings.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/settings.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/settings.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers profile, legal, subscription, payments, markets, domain, notifications and security", () => {
    for (const k of [
      "settings.menu.profile.title",
      "settings.profile.changePassword",
      "settings.legal.pagesTitle",
      "settings.sub.title",
      "settings.pay.codTitle",
      "settings.markets.title",
      "settings.domain.save",
      "settings.notif.open",
      "settings.sec.openCenter",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("settings page integrity", () => {
  const src = read("client/src/pages/Settings.tsx");
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

  it("has no hardcoded Arabic UI text outside comments", () => {
    const offenders = src
      .split("\n")
      .map((line, i) => ({ n: i + 1, line }))
      .filter(({ line }) => ARABIC.test(line) && !line.trim().startsWith("//"))
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(offenders).toEqual([]);
  });

  it("has no fixed root direction or physical classes", () => {
    expect(src).not.toMatch(/dir="rtl"/);
    expect(src).not.toMatch(/\bml-\d/);
    expect(src).not.toMatch(/\bmr-\d/);
    expect(src).not.toMatch(/\bpl-\d/);
    expect(src).not.toMatch(/\bpr-\d/);
    expect(src).not.toMatch(/text-right|text-left/);
  });

  it("keeps phone and email inputs ltr and localizes counts", () => {
    expect(src).toContain('dir="ltr"');
    expect(src).toContain("formatNumber(locale");
    expect(src).toContain("useLanguage()");
  });
});
