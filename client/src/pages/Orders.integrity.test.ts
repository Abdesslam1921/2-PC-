import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

const ARABIC_LETTER = /[\u0621-\u064A\u064B-\u065F]/;

describe("Orders page direction and text integrity", () => {
  const orders = read("client/src/pages/Orders.tsx");
  const lines = orders.split("\n");

  it("has no hardcoded Arabic merchant text (data and comments excluded)", () => {
    const offenders = lines
      .map((line, i) => ({ n: i + 1, line }))
      .filter(
        ({ line }) =>
          ARABIC_LETTER.test(line) &&
          !line.trim().startsWith("//") &&
          !line.trim().startsWith("*")
      )
      .map(({ n, line }) => `${n}: ${line.trim().slice(0, 90)}`);
    expect(offenders, `Arabic text left in Orders.tsx:\n${offenders.join("\n")}`).toEqual(
      []
    );
  });

  it("has no fixed direction or physical layout classes", () => {
    expect(orders).not.toMatch(/dir="rtl"/);
    expect(orders).not.toMatch(/dir=\{[^}]*rtl/);
    expect(orders).not.toMatch(/\bml-/);
    expect(orders).not.toMatch(/\bmr-/);
    expect(orders).not.toMatch(/\bpr-/);
    expect(orders).not.toMatch(/\bpl-/);
    expect(orders).not.toMatch(/text-right/);
    expect(orders).not.toMatch(/text-left/);
  });

  it("uses logical start/end and ms-* for the physical spots", () => {
    expect(orders).toContain("text-start");
    expect(orders).toContain("text-end");
    expect(orders).toContain("ms-1.5");
    expect(orders).toContain("ms-2");
  });
});

describe("settings key wiring", () => {
  it("dashboard shell uses shell.dash.page.settings (not the missing nav key)", () => {
    const layout = read("client/src/components/DashboardLayout.tsx");
    expect(layout).toContain('t("shell.dash.page.settings")');
    expect(layout).not.toContain('t("shell.dash.nav.settings")');
  });

  it("shell.dash.page.settings exists in all three shell dictionaries", () => {
    for (const l of ["ar", "en", "fr"]) {
      const dict = read(`client/src/i18n/dictionaries/shell.${l}.ts`);
      expect(dict, `shell.${l}`).toContain("'shell.dash.page.settings'");
      expect(dict).not.toContain("'shell.dash.nav.settings'");
    }
  });
});