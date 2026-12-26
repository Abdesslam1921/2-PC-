import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION = join("drizzle", "0070_store_public_settings.sql");
const ROLLBACK_DOC = join(
  "docs",
  "migrations",
  "phase-8.4-store-public-settings.md"
);

describe("phase 8.4 storePublicSettings migration contract", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("adds the dedicated column and copies legacy JSON before clearing it", () => {
    expect(sql).toContain("ALTER TABLE `stores` ADD `storePublicSettings` text");
    const copyAt = sql.indexOf("SET `storePublicSettings` = CAST(JSON_EXTRACT");
    const stripAt = sql.indexOf("JSON_REMOVE(`aiStyleConfig`, '$.storePublicSettings')");
    expect(copyAt).toBeGreaterThan(-1);
    expect(stripAt).toBeGreaterThan(copyAt);
    expect(sql).toContain("JSON_VALID(`aiStyleConfig`)");
    expect(sql).toContain("JSON_CONTAINS_PATH(`aiStyleConfig`, 'one', '$.storePublicSettings')");
  });

  it("is safe for MySQL 8 (no MariaDB-only ADD COLUMN IF NOT EXISTS)", () => {
    expect(sql).not.toMatch(/ADD\s+(COLUMN\s+)?IF\s+NOT\s+EXISTS/i);
  });

  it("documents SQL data-copy checks and rollback", () => {
    const doc = readFileSync(ROLLBACK_DOC, "utf8");
    expect(doc).toContain("ALTER TABLE `stores` ADD `storePublicSettings` text");
    expect(doc).toContain("ALTER TABLE `stores` DROP COLUMN `storePublicSettings`");
    expect(doc).toContain("rows_to_copy");
    expect(doc).toContain("rows_copied");
    expect(doc).toContain("JSON_SET");
    expect(doc).toContain("معتمدة ومطبقة على قاعدة التطوير");
  });
});
