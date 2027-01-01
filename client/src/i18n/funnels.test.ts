import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("funnels dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/funnels.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/funnels.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/funnels.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers framework and angle labels, list, AI setup and A/B testing", () => {
    for (const k of [
      "funnels.framework.AIDA.name",
      "funnels.angle.result.label",
      "funnels.length.medium.copy",
      "funnels.title",
      "funnelAi.chooseFramework",
      "funnelAi.createDraft",
      "funnelAb.title",
      "funnelAb.winner",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("funnels pages text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  const files: Array<{ path: string; allowed: RegExp[] }> = [
    { path: "client/src/pages/Funnels.tsx", allowed: [] },
    {
      path: "client/src/pages/FunnelAiSetup.tsx",
      allowed: [/<option value="حسب الولاية">/],
    },
    { path: "client/src/pages/FunnelAbTesting.tsx", allowed: [] },
    { path: "client/src/i18n/funnelLabels.ts", allowed: [] },
  ];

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
      expect(
        offenders,
        `Arabic left in ${path}:\n${offenders.join("\n")}`
      ).toEqual([]);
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

  it("localizes dates and numbers", () => {
    const list = read("client/src/pages/Funnels.tsx");
    expect(list).toContain("localeToTag(locale)");
    expect(read("client/src/pages/FunnelAbTesting.tsx")).toContain(
      "formatNumber(locale"
    );
  });
});
