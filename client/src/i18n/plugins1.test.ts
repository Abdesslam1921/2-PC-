import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

describe("plugins dictionary parity (part 1)", () => {
  const ar = keys(read("client/src/i18n/dictionaries/plugins.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/plugins.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/plugins.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers catalog cards and connection/channel UI", () => {
    for (const k of [
      "pl.card.cod_trust.title",
      "pl.card.negotiator.step4",
      "pl.discover.title",
      "pl.tab.installed",
      "pl.why",
      "pl.sheets.syncNow",
      "pl.notif.smsNote",
      "pl.shark.modeAll",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });
});

describe("Connecteurs part 1 integrity", () => {
  const src = read("client/src/pages/Connecteurs.tsx");
  const lines = src.split(/\r?\n/);
  const ARABIC = /[\u0600-\u06FF]/;

  function part1Lines() {
    const end = lines.findIndex(line =>
      line.includes("إحصائيات حقيقية من زيارات ونقرات")
    );
    expect(end).toBeGreaterThan(0);
    const cardsStart = lines.findIndex(l => l.includes("const cards: Card[] = ["));
    const cardsEnd = lines.findIndex(l => l.includes("const emptyPixel"));
    const formStart = lines.findIndex(l => l.includes("const emptyForm = (): Form"));
    const formEnd = lines.findIndex(l => l.includes("const emptyForms ="));
    return { end, cardsStart, cardsEnd, formStart, formEnd };
  }

  it("has no hardcoded Arabic UI text in part 1 outside server values and customer defaults", () => {
    const { end, cardsStart, cardsEnd, formStart, formEnd } = part1Lines();
    const offenders: string[] = [];
    for (let i = 0; i < end; i++) {
      if (i >= cardsStart && i <= cardsEnd) continue;
      if (i >= formStart && i <= formEnd) continue;
      const line = lines[i];
      if (!ARABIC.test(line)) continue;
      if (/label:\s*`رقم الدعم/.test(line)) continue;
      offenders.push(`${i + 1}: ${line.trim().slice(0, 90)}`);
    }
    expect(offenders).toEqual([]);
  });

  it("does not show Connecteurs or الموصلات in part 1 user-facing strings", () => {
    const { end } = part1Lines();
    const part1 = lines.slice(0, end).join("\n");
    expect(part1).not.toMatch(/CONNECTEURS/);
    expect(part1).not.toMatch(/["']Connecteurs["']/);
    expect(part1).not.toMatch(/APPS & CONNECTEURS/);
    expect(part1).not.toMatch(/الموصلات/);
    expect(part1).not.toMatch(/pl\.eyebrow.*Connecteurs/);
  });

  it("removes fixed root direction and physical classes in part 1", () => {
    const { end } = part1Lines();
    const part1 = lines.slice(0, end).join("\n");
    expect(part1).not.toMatch(/dir="rtl"/);
    expect(part1).not.toMatch(/\bml-\d/);
    expect(part1).not.toMatch(/\bmr-\d/);
    expect(part1).not.toMatch(/\bpl-\d/);
    expect(part1).not.toMatch(/\bpr-\d/);
    expect(part1).not.toMatch(/text-right|text-left/);
  });

  it("keeps technical fields ltr and localizes numbers", () => {
    const { end } = part1Lines();
    const part1 = lines.slice(0, end).join("\n");
    expect(part1).toContain('dir="ltr"');
    expect(part1).toContain("formatNumber(locale,");
    expect(part1).toContain("useLanguage()");
  });
});
