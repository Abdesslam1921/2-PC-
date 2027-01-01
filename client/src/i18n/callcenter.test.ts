import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("call center dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/callcenter.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/callcenter.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/callcenter.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers order statuses, carrier statuses, admin and forship", () => {
    for (const k of [
      "cc.orderStatus.new",
      "cc.orderStatus.fake",
      "cc.carrier.waiting",
      "cc.admin.title",
      "cc.form.createAccount",
      "af.syncAll",
      "af.table.order",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("call center pages integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  for (const path of [
    "client/src/pages/CallCenter.tsx",
    "client/src/pages/AgentForShip.tsx",
    "client/src/i18n/callCenterLabels.ts",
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

  it("localizes order numbers, totals and dates", () => {
    const cc = read("client/src/pages/CallCenter.tsx");
    const af = read("client/src/pages/AgentForShip.tsx");
    expect(cc).toContain('<bdi dir="ltr">');
    expect(af).toContain("localeToTag(locale)");
    expect(af).toContain("orderStatusLabel(t,");
  });
});
