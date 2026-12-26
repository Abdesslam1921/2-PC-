/**
 * Portable logical backup (schema + data) for MySQL/TiDB.
 *
 * Uses the project's existing `mysql2` (no external mysql client required).
 * Credentials come from --env-file, process.env.DATABASE_URL, or ./.env and
 * are NEVER printed.
 *
 * Usage:
 *   node scripts/db-backup.mjs
 *   node scripts/db-backup.mjs --out-dir /var/backups/abdou-store --name db-20261226T020000Z
 *   node scripts/db-backup.mjs --env-file /etc/abdou-store/abdou-store.env --out-dir /tmp/out
 *
 * Outputs:
 *   <out-dir>/<name>.sql
 *   <out-dir>/<name>.manifest.json  (per-table row counts captured at backup time)
 */
import { createConnection } from "mysql2/promise";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index !== -1 && process.argv[index + 1]
    ? process.argv[index + 1]
    : null;
}

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const env = fs.readFileSync(filePath, "utf8");
  const m = env.match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m);
  if (!m) return {};
  return {
    DATABASE_URL: m[1].trim().replace(/^['"]|['"]$/g, ""),
  };
}

const envFileArg = argValue("--env-file");
const OUT_DIR =
  argValue("--out-dir") || path.join(os.tmpdir(), "abdou-store-backups");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const NAME = argValue("--name") || `abdou-backup-${stamp}`;

if (!/^[A-Za-z0-9._-]+$/.test(NAME)) {
  console.error("Invalid backup name:", NAME);
  process.exit(1);
}

let url = "";
if (envFileArg) {
  url = readEnvFile(envFileArg).DATABASE_URL || "";
} else {
  url = (process.env.DATABASE_URL ?? "").trim();
  if (!url) url = readEnvFile(path.join(ROOT, ".env")).DATABASE_URL || "";
}
if (!url) {
  console.error("DATABASE_URL not found (env, --env-file, or .env)");
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const outPath = path.join(OUT_DIR, `${NAME}.sql`);
const manifestPath = path.join(OUT_DIR, `${NAME}.manifest.json`);
const out = fs.createWriteStream(outPath, { encoding: "utf8" });

const write = line =>
  new Promise((resolve, reject) => {
    if (!out.write(line + "\n")) out.once("drain", resolve);
    else resolve();
  });

async function main() {
  const conn = await createConnection(url);
  const tableCounts = {};
  let totalRows = 0;

  try {
    await write("-- Abdou Store manual backup");
    await write(`-- Generated: ${new Date().toISOString()}`);
    await write("SET FOREIGN_KEY_CHECKS=0;");
    await write("SET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';");
    await write("");

    const [tables] = await conn.query(
      "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"
    );
    const nameKey = Object.keys(tables[0] ?? {}).find(k =>
      k.startsWith("Tables_in_")
    );

    for (const row of tables) {
      const table = row[nameKey];
      const [ddlRows] = await conn.query(`SHOW CREATE TABLE \`${table}\``);
      await write(`-- ---------- ${table} ----------`);
      await write(`DROP TABLE IF EXISTS \`${table}\`;`);
      await write(`${ddlRows[0]["Create Table"]};`);

      const [rows] = await conn.query(`SELECT * FROM \`${table}\``);
      tableCounts[table] = rows.length;
      totalRows += rows.length;
      if (rows.length) {
        const cols = Object.keys(rows[0]);
        const colList = cols.map(c => `\`${c}\``).join(", ");
        for (let i = 0; i < rows.length; i += 200) {
          const chunk = rows.slice(i, i + 200);
          const values = chunk
            .map(r => "(" + cols.map(c => conn.escape(r[c])).join(", ") + ")")
            .join(",\n  ");
          await write(
            `INSERT INTO \`${table}\` (${colList}) VALUES\n  ${values};`
          );
        }
      }
      await write("");
      console.log(`${table}: ${rows.length} rows`);
    }

    await write("SET FOREIGN_KEY_CHECKS=1;");
  } finally {
    await conn.end();
  }

  await new Promise(resolve => out.end(resolve));
  const manifest = {
    generatedAt: new Date().toISOString(),
    tableCount: Object.keys(tableCounts).length,
    totalRows,
    tables: tableCounts,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const { size } = fs.statSync(outPath);
  console.log(`\nDONE tables=${manifest.tableCount} rows=${totalRows} bytes=${size}`);
  console.log(`FILE ${outPath}`);
  console.log(`MANIFEST ${manifestPath}`);
}

main().catch(async err => {
  console.error("BACKUP FAILED:", err?.code || err?.message || err);
  try {
    await new Promise(r => out.end(r));
  } catch {}
  process.exit(1);
});
