/**
 * Re-encrypt all stored merchant secrets from the legacy JWT-derived key (v1)
 * to the dedicated SECRETS_ENCRYPTION_KEY envelope (v2).
 *
 * - Idempotent: rows already stored as `v2:` are skipped.
 * - `--dry-run` (default): validates and counts rows per table/column WITHOUT
 *   writing anything.
 * - `--apply`: pre-validates every row (decrypt old, encrypt v2, decrypt v2 and
 *   compare), takes a logical backup via scripts/db-backup.mjs, then updates
 *   each row inside a transaction with a compare-and-set predicate.
 *
 * Secrets, keys, ciphertexts and plaintexts are NEVER printed.
 *
 * Usage:
 *   pnpm exec tsx scripts/reencrypt-secrets.ts --dry-run
 *   pnpm exec tsx scripts/reencrypt-secrets.ts --apply
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { createConnection } from "mysql2/promise";
import {
  decryptSecret,
  encryptSecret,
  getSecretEnvelopeVersion,
} from "../server/secureSecrets";

const TARGETS = [
  { table: "delivery_carrier_connections", column: "apiTokenEncrypted" },
  { table: "merchant_carrier_credentials", column: "api_token" },
  { table: "store_connecteurs", column: "secretEncrypted" },
  { table: "meta_oauth_states", column: "codeVerifierEncrypted" },
  { table: "meta_ad_accounts", column: "accessTokenEncrypted" },
  { table: "tracking_retarget_settings", column: "whatsappTokenEncrypted" },
  { table: "store_connecteur_pixels", column: "accessTokenEncrypted" },
] as const;

type Target = (typeof TARGETS)[number];

type TableReport = {
  table: string;
  column: string;
  total: number;
  v2: number;
  v1: number;
  unreadable: number;
  missing: boolean;
};

const args = process.argv.slice(2);
const unknown = args.filter(a => a !== "--dry-run" && a !== "--apply");
if (unknown.length) {
  console.error(`Unknown argument(s): ${unknown.join(", ")}`);
  process.exit(2);
}
const apply = args.includes("--apply");
if (apply && args.includes("--dry-run")) {
  console.error("Choose either --dry-run or --apply, not both.");
  process.exit(2);
}

const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is not configured");
  process.exit(1);
}

async function columnExists(
  conn: Awaited<ReturnType<typeof createConnection>>,
  target: Target
): Promise<boolean> {
  const [rows] = await conn.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [target.table, target.column]
  );
  return (rows as unknown[]).length > 0;
}

type StoredRow = { id: number; payload: string };

async function loadRows(
  conn: Awaited<ReturnType<typeof createConnection>>,
  target: Target
): Promise<StoredRow[]> {
  const [rows] = await conn.query(
    `SELECT id, \`${target.column}\` AS payload FROM \`${target.table}\`
      WHERE \`${target.column}\` IS NOT NULL AND \`${target.column}\` <> ''
      ORDER BY id`
  );
  return (rows as Array<{ id: number; payload: string }>).map(r => ({
    id: Number(r.id),
    payload: String(r.payload),
  }));
}

function prepareMigration(payload: string): { version: 1 | 2 } {
  const version = getSecretEnvelopeVersion(payload);
  const plaintext = decryptSecret(payload);
  if (version === 1) {
    const next = encryptSecret(plaintext);
    if (!next.startsWith("v2:")) {
      throw new Error("New envelope is not v2");
    }
    const roundTrip = decryptSecret(next);
    if (roundTrip !== plaintext) {
      throw new Error("New envelope failed verification round-trip");
    }
  }
  return { version };
}

function preflightTable(
  target: Target,
  rows: StoredRow[],
  missing: boolean
): TableReport {
  const report: TableReport = {
    table: target.table,
    column: target.column,
    total: rows.length,
    v2: 0,
    v1: 0,
    unreadable: 0,
    missing,
  };
  for (const row of rows) {
    try {
      const { version } = prepareMigration(row.payload);
      if (version === 2) report.v2 += 1;
      else report.v1 += 1;
    } catch {
      report.unreadable += 1;
    }
  }
  return report;
}

function printReport(report: TableReport) {
  if (report.missing) {
    console.log(`${report.table}.${report.column}: missing (skipped)`);
    return;
  }
  console.log(
    `${report.table}.${report.column}: rows=${report.total} v2=${report.v2} v1_to_migrate=${report.v1} unreadable=${report.unreadable}`
  );
}

function runBackup(): void {
  const backup = spawnSync(process.execPath, ["scripts/db-backup.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 15 * 60 * 1000,
  });
  if (backup.status !== 0) {
    const detail = backup.stderr?.trim().split(/\r?\n/).slice(-1)[0] || "unknown error";
    throw new Error(`Backup failed: ${detail}`);
  }
  const fileLine = (backup.stdout ?? "")
    .split(/\r?\n/)
    .find(line => line.startsWith("FILE "));
  console.log(`Backup OK${fileLine ? ` → ${fileLine.slice(5)}` : ""}`);
}

async function main() {
  const conn = await createConnection({ uri: databaseUrl });
  try {
    const tables: Array<{ target: Target; rows: StoredRow[]; exists: boolean }> =
      [];
    const reports: TableReport[] = [];

    for (const target of TARGETS) {
      const exists = await columnExists(conn, target);
      const rows = exists ? await loadRows(conn, target) : [];
      const report = preflightTable(target, rows, !exists);
      tables.push({ target, rows, exists });
      reports.push(report);
      printReport(report);
    }

    const unreadable = reports.reduce((sum, r) => sum + r.unreadable, 0);
    const toMigrate = reports.reduce((sum, r) => sum + r.v1, 0);

    if (unreadable > 0) {
      console.error(
        `ABORT: ${unreadable} secret payload(s) could not be read with the configured keys.`
      );
      process.exitCode = 1;
      return;
    }

    if (!apply) {
      console.log(
        `DRY-RUN complete: total=${reports.reduce((s, r) => s + r.total, 0)} v2=${reports.reduce((s, r) => s + r.v2, 0)} to_migrate=${toMigrate} (no writes)`
      );
      return;
    }

    if (toMigrate === 0) {
      console.log("Nothing to re-encrypt: all stored secrets are already v2.");
      return;
    }

    runBackup();

    await conn.query("START TRANSACTION");
    try {
      for (const { target, rows, exists } of tables) {
        if (!exists) continue;
        for (const row of rows) {
          if (getSecretEnvelopeVersion(row.payload) === 2) continue;
          const plaintext = decryptSecret(row.payload);
          const next = encryptSecret(plaintext);
          if (!next.startsWith("v2:") || decryptSecret(next) !== plaintext) {
            throw new Error(`Verification failed for ${target.table}.${target.column}`);
          }
          const [result] = await conn.query(
            `UPDATE \`${target.table}\` SET \`${target.column}\` = ?
              WHERE id = ? AND \`${target.column}\` = ?`,
            [next, row.id, row.payload]
          );
          const affected = (result as { affectedRows?: number }).affectedRows ?? 0;
          if (affected !== 1) {
            throw new Error(
              `Concurrent modification detected on ${target.table}.${target.column}`
            );
          }
        }
      }
      await conn.query("COMMIT");
    } catch (error) {
      await conn.query("ROLLBACK");
      throw error;
    }

    let remainingV1 = 0;
    let postUnreadable = 0;
    for (const target of TARGETS) {
      const exists = await columnExists(conn, target);
      if (!exists) continue;
      const rows = await loadRows(conn, target);
      for (const row of rows) {
        try {
          const version = getSecretEnvelopeVersion(row.payload);
          decryptSecret(row.payload);
          if (version === 1) remainingV1 += 1;
        } catch {
          postUnreadable += 1;
        }
      }
    }

    console.log(
      `APPLY complete: migrated=${toMigrate} remaining_v1=${remainingV1} unreadable=${postUnreadable}`
    );
    if (remainingV1 > 0 || postUnreadable > 0) {
      console.error("Post-verification found remaining legacy or unreadable rows.");
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
}

main().catch(error => {
  console.error(
    "Re-encryption failed:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
