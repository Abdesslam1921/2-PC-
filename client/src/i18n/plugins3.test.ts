import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("plugins dictionary parity (part 3 / full)", () => {
  const ar = keys(read("client/src/i18n/dictionaries/plugins.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/plugins.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/plugins.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers retargeting, message order, negotiator and shared footer", () => {
    for (const k of [
      "pl.rt.heading",
      "pl.rt.runNow",
      "pl.msg.previewHeading",
      "pl.neg.autoTitle",
      "pl.neg.customRules",
      "pl.neg.exampleHeading",
      "pl.footer.save",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("Connecteurs part 3 integrity", () => {
  const src = read("client/src/pages/Connecteurs.tsx");
  const lines = src.split(/\r?\n/);
  const ARABIC = /[\u0600-\u06FF]/;

  function part3() {
    const start = lines.findIndex(l => l.includes('t("pl.rt.heading")'));
    expect(start).toBeGreaterThan(0);
    return lines.slice(start).join("\n").split("\n");
  }

  const customerContent = [
    /form\.messageOrderTitle \|\|/,
    /"مرحبًا! يمكنك إرسال طلبك الآن عبر هذه النافذة\."\}/,
    /<b>(الاسم|الهاتف|الولاية|العنوان|الرسالة):<\/b>/,
    /form\.messageOrderButtonText \|\|/,
    /<b>الزبون:<\/b>/,
    /<b>AI:<\/b>/,
    /^\s*الآن\.\s*$/,
  ];

  it("has no hardcoded Arabic UI text in part 3 outside customer preview copy", () => {
    const offenders = part3()
      .map((line, i) => ({ n: i + 1, line }))
      .filter(
        ({ line }) =>
          ARABIC.test(line) &&
          !line.trim().startsWith("//") &&
          !line.trim().startsWith("*") &&
          !customerContent.some(rx => rx.test(line))
      )
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(offenders).toEqual([]);
  });

  it("uses approved plugins terminology without Connecteurs or الموصلات in user-facing strings", () => {
    expect(src).not.toMatch(/CONNECTEURS/);
    expect(src).not.toMatch(/["']Connecteurs["']/);
    expect(src).not.toMatch(/الموصلات/);
  });

  it("has no fixed root direction or physical classes in part 3", () => {
    const part = part3().join("\n");
    expect(part).not.toMatch(/dir="rtl"/);
    expect(part).not.toMatch(/\bml-\d/);
    expect(part).not.toMatch(/\bmr-\d/);
    expect(part).not.toMatch(/\bpl-\d/);
    expect(part).not.toMatch(/\bpr-\d/);
    expect(part).not.toMatch(/text-right|text-left/);
  });

  it("keeps technical fields ltr and localizes metric numbers", () => {
    const part = part3().join("\n");
    expect(part).toContain('dir="ltr"');
    expect(part).toContain("formatNumber(locale, value)");
    expect(part).toContain("useLanguage()");
  });
});
