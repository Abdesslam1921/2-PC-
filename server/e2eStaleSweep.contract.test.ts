import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("e2e stale leftover sweep contract", () => {
  it("sweeps old e2e-* leftovers before creating the current run owner", () => {
    const run = read("e2e/run.ts");
    const sweepAt = run.indexOf("sweepStaleE2eData(conn)");
    const createAt = run.indexOf("createOwner(conn)");
    expect(sweepAt).toBeGreaterThan(-1);
    expect(createAt).toBeGreaterThan(-1);
    expect(sweepAt).toBeLessThan(createAt);
    expect(run).toContain("countStaleE2eLeftovers");
  });

  it("scopes stale sweep to e2e users/stores and protects store-1", () => {
    const db = read("e2e/db.ts");
    expect(db).toContain("sweepStaleE2eData");
    expect(db).toContain("openId LIKE 'e2e-%' AND openId <> ?");
    expect(db).toContain('startsWith("e2e-")');
    expect(db).toContain("row.id) === 30001 || row.slug === \"store-1\"");
    expect(db).toContain("Refusing stale e2e sweep");
    expect(db).toContain('name.startsWith("e2e-probe-")');
  });

  it("reports global stale e2e leftovers in cleanup verification", () => {
    const db = read("e2e/db.ts");
    expect(db).toContain("countStaleE2eLeftovers");
    expect(db).toContain("u.openId LIKE 'e2e-%' AND s.slug LIKE 'e2e-%'");
    const run = read("e2e/run.ts");
    expect(run).toContain("stale_e2e_stores");
    expect(run).toContain("stale_e2e_users");
    expect(run).toContain("staleCleanup: staleCleanup ?? null");
  });
});
