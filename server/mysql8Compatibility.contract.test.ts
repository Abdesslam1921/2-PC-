import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DRIZZLE_DIR = "drizzle";
const sqlFiles = readdirSync(DRIZZLE_DIR).filter(file => file.endsWith(".sql"));

describe("MySQL 8 migration compatibility", () => {
  it("contains no MariaDB-only column/index IF [NOT] EXISTS syntax", () => {
    const offenders: string[] = [];
    for (const file of sqlFiles) {
      const sql = readFileSync(join(DRIZZLE_DIR, file), "utf8");
      if (
        /ALTER\s+TABLE\s+[^\n;]*\bADD\s+(?:COLUMN\s+)?IF\s+NOT\s+EXISTS\b/i.test(
          sql
        ) ||
        /ALTER\s+TABLE\s+[^\n;]*\bDROP\s+(?:COLUMN\s+)?IF\s+EXISTS\b/i.test(
          sql
        ) ||
        /ALTER\s+TABLE\s+[^\n;]*\b(?:ADD|DROP)\s+(?:INDEX|KEY)\s+IF\s+EXISTS\b/i.test(
          sql
        ) ||
        /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\b/i.test(sql)
      ) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps the legacy upsell column migrations valid for MySQL 8", () => {
    const m55 = readFileSync(join(DRIZZLE_DIR, "0055_omniscient_agent_brand.sql"), "utf8");
    const m56 = readFileSync(join(DRIZZLE_DIR, "0056_lame_maria_hill.sql"), "utf8");
    expect(m55).toContain("ADD COLUMN `upsellProductId` int");
    expect(m56).toContain("ADD COLUMN `upsellViewType`");
    expect(m55).not.toMatch(/IF NOT EXISTS/i);
    expect(m56).not.toMatch(/ADD COLUMN IF NOT EXISTS/i);
  });

  it("ships a bootstrap runner whose offline scan passes", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/bootstrap-db.mjs", "--scan-only"],
      { encoding: "utf8", timeout: 30_000 }
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("scan-only OK");
  });
});
