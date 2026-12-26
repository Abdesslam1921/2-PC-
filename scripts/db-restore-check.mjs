/**
 * Verify a logical backup by restoring it into a scratch database and
 * comparing table/row counts.
 *
 * Usage:
 *   node scripts/db-restore-check.mjs <path-to-dump.sql|dump.sql.gz>
 *   node scripts/db-restore-check.mjs <dump> --manifest <manifest.json>
 *   node scripts/db-restore-check.mjs <dump> --env-file /etc/abdou-store/abdou-store.env
 *
 * - When a manifest (from scripts/db-backup.mjs) is present, counts are
 *   compared against the manifest captured at backup time (safe for older
 *   backups even if production data changed since).
 * - Otherwise counts are compared against the current source database.
 * - Scratch DB is created via RESTORE_ADMIN_URL / MYSQL_ADMIN_URL (fallback:
 *   DATABASE_URL) and dropped afterwards; the source is untouched.
 * - Credentials are never printed.
 */
import { createConnection } from "mysql2/promise";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index !== -1 && process.argv[index + 1]
    ? process.argv[index + 1]
    : null;
}

const positional = process.argv.slice(2).filter((arg, i, all) => {
  if (arg.startsWith("--")) return false;
  const prev = all[i - 1];
  return ![
    "--manifest",
    "--env-file",
    "--target-db",
  ].includes(prev ?? "");
});

const dumpArg = positional[0];
if (!dumpArg || !fs.existsSync(dumpArg)) {
  console.error("Dump file not found:", dumpArg ?? "(missing argument)");
  process.exit(1);
}

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const env = fs.readFileSync(filePath, "utf8");
  const m = env.match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m);
  if (!m) return {};
  return { DATABASE_URL: m[1].trim().replace(/^['"]|['"]$/g, "") };
}

let url = "";
const envFileArg = argValue("--env-file");
if (envFileArg) {
  url = readEnvFile(envFileArg).DATABASE_URL || "";
} else {
  url = (process.env.DATABASE_URL ?? "").trim();
  if (!url) url = readEnvFile(path.join(ROOT, ".env")).DATABASE_URL || "";
}

let manifestPath = argValue("--manifest");
if (!manifestPath) {
  const auto = dumpArg.replace(/\.sql(\.gz)?$/i, ".manifest.json");
  if (auto !== dumpArg && fs.existsSync(auto)) manifestPath = auto;
}
if (manifestPath && !fs.existsSync(manifestPath)) {
  console.error("Manifest file not found:", manifestPath);
  process.exit(1);
}

const adminUrl =
  (process.env.RESTORE_ADMIN_URL ?? "").trim() ||
  (process.env.MYSQL_ADMIN_URL ?? "").trim() ||
  url;
if (!adminUrl) {
  console.error(
    "Set RESTORE_ADMIN_URL (or MYSQL_ADMIN_URL / DATABASE_URL) to create the scratch database"
  );
  process.exit(1);
}
if (!manifestPath && !url) {
  console.error("DATABASE_URL not found (env, --env-file, or .env)");
  process.exit(1);
}
const targetDbArg = argValue("--target-db");
const scratch = `restore_check_${Date.now()}`;
if (!/^[A-Za-z0-9_]+$/.test(scratch)) throw new Error("bad scratch db name");
if (targetDbArg && !/^[A-Za-z0-9_]+$/.test(targetDbArg)) {
  console.error("Invalid --target-db name");
  process.exit(1);
}

async function tableCounts(conn) {
  const [rows] = await conn.query(
    "SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE='BASE TABLE'"
  );
  const counts = {};
  for (const r of rows) {
    const [c] = await conn.query(`SELECT COUNT(*) AS n FROM \`${r.t}\``);
    counts[r.t] = Number(c[0].n);
  }
  return counts;
}

async function main() {
  const admin = await createConnection({ uri: adminUrl, multipleStatements: true });
  const targetDb = targetDbArg || scratch;
  if (targetDbArg) {
    console.log(`using existing test database: ${targetDb}`);
  } else {
    await admin.query(`CREATE DATABASE \`${scratch}\` CHARACTER SET utf8mb4`);
    console.log("scratch database created");
  }

  const rawDump = fs.readFileSync(dumpArg);
  const isGzip = rawDump[0] === 0x1f && rawDump[1] === 0x8b;
  const sql = (isGzip ? gunzipSync(rawDump) : rawDump).toString("utf8");
  const scratchUrl = new URL(adminUrl);
  scratchUrl.pathname = `/${targetDb}`;
  const target = await createConnection({
    uri: scratchUrl.toString(),
    multipleStatements: true,
  });

  await target.query(sql);
  console.log("dump applied");

  const restored = await tableCounts(target);
  const restoredTables = Object.keys(restored);

  let expected;
  let sourceLabel;
  let srcConn = null;
  if (manifestPath) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    expected = manifest.tables ?? {};
    sourceLabel = `manifest (${path.basename(manifestPath)})`;
  } else {
    srcConn = await createConnection(url);
    expected = await tableCounts(srcConn);
    sourceLabel = "current source database";
  }
  const expectedTables = Object.keys(expected);
  const missing = expectedTables.filter(t => !(t in restored));
  const mismatched = expectedTables.filter(
    t => t in restored && restored[t] !== expected[t]
  );
  const extra = restoredTables.filter(t => !(t in expected));

  console.log(
    `\nexpected tables=${expectedTables.length} restored tables=${restoredTables.length} (${sourceLabel})`
  );
  console.log(`missing=${missing.length} mismatched=${mismatched.length} extra=${extra.length}`);
  if (missing.length) console.log("missing:", missing.join(", "));
  if (mismatched.length) {
    console.log(
      "mismatched:",
      mismatched.map(t => `${t}(${expected[t]}->${restored[t]})`).join(", ")
    );
  }
  if (extra.length) console.log("extra:", extra.join(", "));

  if (srcConn) await srcConn.end();
  await target.end();
  if (targetDbArg) {
    await admin.end();
    console.log(`left existing test database in place (${targetDb})`);
  } else {
    await admin.query(`DROP DATABASE \`${scratch}\``);
    await admin.end();
    console.log(`scratch database dropped (${scratch})`);
  }

  const ok = missing.length === 0 && mismatched.length === 0;
  console.log(ok ? "\nRESULT: RESTORE VERIFIED" : "\nRESULT: RESTORE MISMATCH");
  process.exit(ok ? 0 : 2);
}

main().catch(async err => {
  console.error("RESTORE-CHECK FAILED:", err?.code || err?.message || err);
  process.exit(1);
});
