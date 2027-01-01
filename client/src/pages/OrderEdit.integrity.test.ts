import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

const ARABIC_LETTER = /[\u0621-\u064A\u064B-\u065F]/;

describe("OrderEdit page direction and text integrity", () => {
  const source = read("client/src/pages/OrderEdit.tsx");
  const lines = source.split(/\r?\n/);

  it("has no hardcoded Arabic merchant text (data and comments excluded)", () => {
    const offenders = lines
      .map((line, i) => ({ n: i + 1, line }))
      .filter(
        ({ line }) =>
          ARABIC_LETTER.test(line) &&
          !line.trim().startsWith("//") &&
          !line.trim().startsWith("*")
      )
      .map(({ n, line }) => n + ": " + line.trim().slice(0, 90));
    expect(
      offenders,
      "Arabic text left in OrderEdit.tsx:\n" + offenders.join("\n")
    ).toEqual([]);
  });

  it("has no fixed direction on containers or physical layout classes", () => {
    expect(source).not.toMatch(/<div[^>]*\bdir=/);
    expect(source).not.toMatch(/<form[^>]*\bdir=/);
    expect(source).not.toMatch(/<table[^>]*\bdir=/);
    expect(source).not.toMatch(/dir=\{[^}]*rtl/);
    expect(source).not.toMatch(/\bml-/);
    expect(source).not.toMatch(/\bmr-/);
    expect(source).not.toMatch(/\bpl-/);
    expect(source).not.toMatch(/\bpr-/);
    expect(source).not.toMatch(/text-right/);
    expect(source).not.toMatch(/text-left/);
    expect(source).not.toMatch(/\bright-/);
    expect(source).not.toMatch(/\bleft-/);
  });

  it("page root has no dir; phone/email and numbers ltr, script textareas auto", () => {
    expect(source.match(/dir="ltr"/g) ?? []).toHaveLength(4);
    expect(source.match(/<bdi dir="ltr">/g) ?? []).toHaveLength(2);
    expect(source.match(/<textarea[^>]*dir="auto"/g) ?? []).toHaveLength(2);
    expect(source.match(/dir="auto"/g) ?? []).toHaveLength(2);
    expect(source.match(/dir="rtl"/g) ?? []).toHaveLength(0);
  });

  it("uses logical margin classes instead of physical ones", () => {
    expect(source).toContain("me-2");
    expect(source).toContain("ps-4");
  });
});
