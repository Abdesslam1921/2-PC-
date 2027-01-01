import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("reports dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/reports.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/reports.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/reports.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers profitability, media buying and AI analytics", () => {
    for (const k of [
      "profit.title",
      "profit.col.trueProfit",
      "profit.accounts.emptyTitle",
      "profit.ai.analyze",
      "media.starter",
      "media.mcp.connect",
      "media.preview.confirmPhrase",
      "ai.title",
      "ai.cro.point.product",
      "ai.wilaya.title",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("reports pages text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  for (const path of [
    "client/src/pages/Profitability.tsx",
    "client/src/pages/MediaBuying.tsx",
    "client/src/pages/AiAnalytics.tsx",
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
      expect(
        offenders,
        `Arabic left in ${path}:\n${offenders.join("\n")}`
      ).toEqual([]);
    });

    it(`${path} has no fixed root direction or physical classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/dir="rtl"/);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
    });
  }

  it("isolates order numbers and prices with bdi and localizes numbers", () => {
    const profit = read("client/src/pages/Profitability.tsx");
    expect(profit).toContain('<bdi dir="ltr">');
    expect(profit).toContain("localeToTag(locale)");
    expect(read("client/src/pages/AiAnalytics.tsx")).toContain(
      "formatNumber(locale"
    );
    expect(profit).not.toContain("الموصل");
  });
});
