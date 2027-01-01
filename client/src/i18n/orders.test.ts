import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map((m) => m[1]);

describe("orders dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/orders.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/orders.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/orders.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("has the expected feature/status keys", () => {
    for (const k of [
      "orders.page.title",
      "orders.status.new",
      "orders.status.delivered",
      "orders.bulk.upload",
      "orders.manual.save",
      "orders.currency",
    ]) {
      expect(ar).toContain(k);
      expect(en).toContain(k);
      expect(fr).toContain(k);
    }
  });

  it("keeps shell and auth counts consistent across locales", () => {
    for (const ns of ["shell", "auth"]) {
      const counts = (["ar", "en", "fr"] as const).map(
        (l) => keys(read(`client/src/i18n/dictionaries/${ns}.${l}.ts`)).length
      );
      expect(new Set(counts).size, `${ns} counts`).toBe(1);
    }
  });
});