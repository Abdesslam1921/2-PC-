import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("plugins dictionary parity (part 2)", () => {
  const ar = keys(read("client/src/i18n/dictionaries/plugins.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/plugins.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/plugins.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers protection, tracking and analytics UI", () => {
    for (const k of [
      "pl.shark.statsDesc",
      "pl.orderClean.rulesHeading",
      "pl.contact.placesHeading",
      "pl.thankYou.previewHeading",
      "pl.guard.heading",
      "pl.adShield.blockMeta",
      "pl.pixel.tokenHint",
      "pl.track.statusHeading",
      "pl.track.variables",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("Connecteurs part 2 integrity", () => {
  const src = read("client/src/pages/Connecteurs.tsx");
  const lines = src.split(/\r?\n/);
  const ARABIC = /[\u0600-\u06FF]/;

  function range() {
    const start = lines.findIndex(l => l.includes('t("pl.shark.statsDesc")'));
    const end = lines.findIndex(
      (l, i) =>
        i > start &&
        (l.includes("Retargeting · رسالة تخفيض بعد التسليم") ||
          l.includes("pl.rt.heading"))
    );
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    return { start, end };
  }

  const customerPreview = [
    /form\.sharkTitle \|\|/,
    /form\.sharkDescriptionBefore \|\|/,
    /"يمكنك الاستفادة من تخفيض خاص"/,
    /"هذا التخفيض لن يظهر لك مرة أخرى"/,
    /form\.sharkButtonText \|\|/,
    /"الاستفادة من هذا التخفيض"/,
    /<Phone className="size-4" \/> اتصال/,
    /^\s*شكرًا لك\s*$/,
    /"تم إرسال طلبك بنجاح، سنتصل بك في أقرب وقت\."/,
    /form\.thankYouButtonText \|\| "خروج"/,
    /form\.trackTitle \|\|/,
    /form\.trackHint \|\|/,
    /"أرسل رقم طلبك وسنرد عليك مباشرة…"/,
    /form\.trackCta \|\|/,
  ];

  it("has no hardcoded Arabic UI text in part 2 outside customer preview copy", () => {
    const { start, end } = range();
    const offenders: string[] = [];
    for (let i = start; i < end; i++) {
      const line = lines[i];
      if (!ARABIC.test(line)) continue;
      if (customerPreview.some(rx => rx.test(line))) continue;
      offenders.push(`${i + 1}: ${line.trim().slice(0, 90)}`);
    }
    expect(offenders).toEqual([]);
  });

  it("removes physical direction classes in part 2", () => {
    const { start, end } = range();
    const part = lines.slice(start, end).join("\n");
    expect(part).not.toMatch(/dir="rtl"/);
    expect(part).not.toMatch(/text-right|text-left/);
  });

  it("keeps technical fields ltr and localizes dates and numbers", () => {
    const { start, end } = range();
    const part = lines.slice(start, end).join("\n");
    expect(part).toContain('dir="ltr"');
    expect(part).toContain("localeToTag(locale)");
    expect(part).toContain("formatNumber(locale,");
  });

  it("uses approved plugins terminology without forbidden labels", () => {
    const { start, end } = range();
    const part = lines.slice(start, end).join("\n");
    expect(part).not.toMatch(/CONNECTEURS/);
    expect(part).not.toMatch(/["']Connecteurs["']/);
    expect(part).not.toMatch(/الموصلات/);
  });
});
