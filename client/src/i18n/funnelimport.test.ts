import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("funnel import dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/funnelimport.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/funnelimport.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/funnelimport.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers import wizard, landing preview chrome and stage labels", () => {
    for (const k of [
      "fi.stage.import",
      "fi.importTitle",
      "fi.detailsDesc",
      "lp.status.saved",
      "lp.qa.blocked",
      "lp.stage.attention",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("funnel import and landing preview integrity", () => {
  const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

  it("FunnelImportSetup has no hardcoded Arabic UI text outside data and customer CTA", () => {
    const allowed = [
      /label="اطلب الآن · الدفع عند الاستلام"/,
      /<option value="حسب الولاية">/,
    ];
    const offenders = read("client/src/pages/FunnelImportSetup.tsx")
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

  it("LandingPreview keeps only customer-facing campaign copy in Arabic", () => {
    const allowed = [
      /dir="rtl"/,
      /alt="مشهد إعلاني مولد للمنتج"/,
      /اخترت: \{commitChoice\}/,
      /^\s*تغيير\s*$/,
      /خطوة سريعة قبل تأكيد الطلب/,
      /اختيارك يجهّز طلبك فقط/,
      /^\s*اختر الخيار\s*$/,
      /"الخيار الأساسي"/,
      /أجب على السؤال أعلاه ليظهر نموذج تأكيد الطلب مباشرة/,
      /جارٍ تجهيز نموذج الطلب…/,
      /"أكّد طلبك"/,
      /"اختر خيارك للطلب"/,
      /"اطلب الآن · الدفع عند الاستلام"/,
    ];
    const offenders = read("client/src/pages/LandingPreview.tsx")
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

  for (const path of [
    "client/src/pages/FunnelImportSetup.tsx",
    "client/src/pages/LandingPreview.tsx",
  ]) {
    it(`${path} has no physical margin or text alignment classes`, () => {
      const src = read(path);
      expect(src).not.toMatch(/\bml-\d/);
      expect(src).not.toMatch(/\bmr-\d/);
      expect(src).not.toMatch(/\bpl-\d/);
      expect(src).not.toMatch(/\bpr-\d/);
      expect(src).not.toMatch(/text-right|text-left/);
    });
  }

  it("FunnelImportSetup root has no fixed direction", () => {
    expect(read("client/src/pages/FunnelImportSetup.tsx")).not.toMatch(
      /dir="rtl"/
    );
  });

  it("localizes prices and dates", () => {
    const importPage = read("client/src/pages/FunnelImportSetup.tsx");
    expect(importPage).toContain("localeToTag(locale)");
    expect(importPage).toContain('<bdi dir="ltr">');
  });
});
