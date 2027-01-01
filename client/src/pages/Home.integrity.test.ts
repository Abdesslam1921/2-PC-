import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const ARABIC_LETTER = /[\u0621-\u064A\u064B-\u065F]/;

describe("Home page direction and text integrity", () => {
  const home = read("client/src/pages/Home.tsx");
  const lines = home.split("\n");

  it("has no hardcoded Arabic merchant text (comments excluded)", () => {
    const offenders = lines
      .map((line, i) => ({ n: i + 1, line }))
      .filter(
        ({ line }) =>
          ARABIC_LETTER.test(line) &&
          !line.trim().startsWith("//") &&
          !line.trim().startsWith("*")
      )
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(
      offenders,
      `Arabic text left in Home.tsx:\n${offenders.join("\n")}`
    ).toEqual([]);
  });

  it("has no fixed direction or physical layout classes", () => {
    expect(home).not.toMatch(/dir="rtl"/);
    expect(home).not.toMatch(/\bml-\d/);
    expect(home).not.toMatch(/\bmr-\d/);
    expect(home).not.toMatch(/\bpl-\d/);
    expect(home).not.toMatch(/\bpr-\d/);
    expect(home).not.toMatch(/text-right/);
    expect(home).not.toMatch(/text-left/);
  });

  it("isolates order numbers and prices with bdi", () => {
    expect(home).toContain('<bdi dir="ltr">');
    expect(home).toContain("order.orderNumber");
    expect(home).toContain("money(order.total)");
  });

  it("uses logical start/end spacing and localized formatting", () => {
    expect(home).toContain("text-start");
    expect(home).toContain("ms-2");
    expect(home).toContain("formatNumber(locale");
    expect(home).toContain("localeToTag(locale)");
  });
});

describe("PresentationNotice shared component", () => {
  const pageIntro = read("client/src/components/PageIntro.tsx");

  it("renders its Arabic notice through the i18n dictionary", () => {
    expect(pageIntro).toContain('t("home.notice")');
    expect(ARABIC_LETTER.test(pageIntro)).toBe(false);
  });
});
