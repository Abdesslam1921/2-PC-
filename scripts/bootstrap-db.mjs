/**
 * MySQL 8 bootstrap + migration runner for a fresh database.
 *
 * Usage:
 *   node scripts/bootstrap-db.mjs --scan-only
 *   DATABASE_URL=mysql://user:pass@127.0.0.1:3306/abdou_store?charset=utf8mb4 \
 *     node scripts/bootstrap-db.mjs
 *   MYSQL_ADMIN_URL=mysql://root:pass@127.0.0.1:3306/mysql \
 *     DATABASE_URL=mysql://app:pass@127.0.0.1:3306/abdou_store?charset=utf8mb4 \
 *     node scripts/bootstrap-db.mjs --create-database
 *
 * - `--scan-only` reads drizzle/*.sql without connecting and fails on syntax
 *   that MySQL 8 does not support (e.g. MariaDB's ADD COLUMN IF NOT EXISTS).
 * - With `--create-database`, MYSQL_ADMIN_URL is used only to run
 *   `CREATE DATABASE IF NOT EXISTS ... CHARACTER SET utf8mb4`. The app URL is
 *   then used to apply all migrations with drizzle-orm's own migrator and
 *   records them in `__drizzle_migrations` (same table as drizzle-kit).
 * - Credentials are never printed.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createConnection } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIGRATIONS_DIR = path.join(ROOT, "drizzle");

const args = new Set(process.argv.slice(2));
const scanOnly = args.has("--scan-only");
const createDatabase = args.has("--create-database");

const UNSUPPORTED_MYSQL8 = [
  {
    name: "ADD COLUMN IF NOT EXISTS (MariaDB only)",
    re: /ALTER\s+TABLE\s+[^\n;]*\bADD\s+(?:COLUMN\s+)?IF\s+NOT\s+EXISTS\b/i,
  },
  {
    name: "DROP COLUMN IF EXISTS (MariaDB only)",
    re: /ALTER\s+TABLE\s+[^\n;]*\bDROP\s+(?:COLUMN\s+)?IF\s+EXISTS\b/i,
  },
  {
    name: "ADD INDEX/DROP INDEX IF EXISTS (MariaDB only)",
    re: /ALTER\s+TABLE\s+[^\n;]*\b(?:ADD|DROP)\s+(?:INDEX|KEY)\s+IF\s+EXISTS\b/i,
  },
  {
    name: "CREATE INDEX IF NOT EXISTS (MariaDB only)",
    re: /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\b/i,
  },
];

function listSqlFiles() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter(name => name.endsWith(".sql"))
    .sort();
}

function scanMigrations() {
  const files = listSqlFiles();
  const problems = [];
  for (const file of files) {
    const full = path.join(MIGRATIONS_DIR, file);
    const bytes = fs.readFileSync(full);
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      problems.push(`${file}: UTF-8 BOM`);
    }
    const sql = bytes.toString("utf8");
    for (const rule of UNSUPPORTED_MYSQL8) {
      if (rule.re.test(sql)) problems.push(`${file}: ${rule.name}`);
    }
  }
  return { files, problems };
}

function parseDbName(urlString) {
  const parsed = new URL(urlString);
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (!name) throw new Error("DATABASE_URL must include a database name.");
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error("Database name contains unsupported characters.");
  }
  return name;
}

function mysqlVersionCheck(version) {
  if (/tidb/i.test(version)) return null;
  if (/mariadb/i.test(version)) {
    return `MariaDB is not supported (${version}); install MySQL 8.0.13+`;
  }
  const m = version.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return `Cannot parse server version "${version}"`;
  const [major, minor, patch] = m.slice(1).map(Number);
  if (major < 8) return `MySQL 8.0.13+ is required (server is ${version})`;
  if (major === 8 && (minor < 0 || (minor === 0 && patch < 13))) {
    return `MySQL 8.0.13+ is required (server is ${version})`;
  }
  return null;
}

async function main() {
  const scan = scanMigrations();
  console.log(`[bootstrap] scanned ${scan.files.length} migration files`);
  if (scan.problems.length) {
    for (const problem of scan.problems) {
      console.error(`[bootstrap] incompatible: ${problem}`);
    }
    process.exit(1);
  }
  if (scanOnly) {
    console.log("[bootstrap] scan-only OK: migrations are MySQL 8 compatible");
    return;
  }

  const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    console.error("DATABASE_URL is required (or use --scan-only).");
    process.exit(1);
  }
  const dbName = parseDbName(databaseUrl);

  if (createDatabase) {
    const adminUrl = (process.env.MYSQL_ADMIN_URL ?? "").trim();
    if (!adminUrl) {
      console.error("MYSQL_ADMIN_URL is required with --create-database.");
      process.exit(1);
    }
    const admin = await createConnection(adminUrl);
    try {
      await admin.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      console.log(`[bootstrap] database ensured: ${dbName} (utf8mb4)`);
    } finally {
      await admin.end();
    }
  }

  const conn = await createConnection(databaseUrl);
  try {
    const [versionRows] = await conn.query("SELECT VERSION() AS version");
    const version = String(versionRows?.[0]?.version ?? "unknown");
    console.log(`[bootstrap] server version: ${version}`);
    const versionProblem = mysqlVersionCheck(version);
    if (versionProblem) {
      console.error(`[bootstrap] ${versionProblem}`);
      process.exitCode = 1;
      return;
    }
    await conn.query("SET NAMES utf8mb4");

    const [existing] = await conn.query(
      "SELECT COUNT(*) AS c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'",
      [dbName]
    );
    console.log(`[bootstrap] existing base tables: ${Number(existing?.[0]?.c ?? 0)}`);

    const db = drizzle(conn);
    await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
    console.log("[bootstrap] migrations applied");

    const [migrationRows] = await conn.query(
      "SELECT COUNT(*) AS c FROM `__drizzle_migrations`"
    );
    const [tableRows] = await conn.query(
      "SELECT COUNT(*) AS c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'",
      [dbName]
    );
    console.log(
      `[bootstrap] DONE migrations=${Number(migrationRows?.[0]?.c ?? 0)} tables=${Number(tableRows?.[0]?.c ?? 0)}`
    );
  } finally {
    await conn.end();
  }
}

main().catch(error => {
  console.error("[bootstrap] FAILED:", error?.code || error?.message || error);
  process.exit(1);
});
