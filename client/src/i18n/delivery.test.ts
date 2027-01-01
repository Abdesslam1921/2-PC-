import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("delivery dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/delivery.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/delivery.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/delivery.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers delivery configuration, carriers and ProShip", () => {
    for (const k of [
      "delivery.title.config",
      "delivery.wilaya.heading",
      "delivery.form.saveAccount",
      "delivery.carrierChoice.title",
      "forship.title",
      "forship.statusChangeAria",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("delivery pages text and direction integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;
  const files: Array<{ path: string; allowed: RegExp[] }> = [
    {
      path: "client/src/pages/Delivery.tsx",
      allowed: [/\["true", "1", "yes", "نعم"\]/, /`مكتب \$\{rate\.wilayaName\}`/],
    },
    { path: "client/src/pages/ForShip.tsx", allowed: [] },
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

  it("localizes dates, numbers and order numbers", () => {
    const forship = read("client/src/pages/ForShip.tsx");
    expect(forship).toContain("localeToTag(locale)");
    expect(forship).toContain('<bdi dir="ltr">');
    expect(forship).toContain("orderStatusOptions(t)");
    expect(read("client/src/pages/Delivery.tsx")).toContain("formatNumber(locale");
  });
});
