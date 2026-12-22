/**
 * Phase 7.2c — materialize the initial published Modern storefront for legacy
 * stores that have ZERO published versions.
 *
 * Safe by default: DRY-RUN performs SELECTs only and prints the plan (including
 * store-1 checksum) for review.
 *
 *   pnpm exec tsx scripts/storefront-legacy-migrate.ts
 *   pnpm exec tsx scripts/storefront-legacy-migrate.ts --apply --backup <file>
 *   pnpm exec tsx scripts/storefront-legacy-migrate.ts --rollback-run <runId>
 *
 * Guarantees:
 *  - store-1 (id 30001 / slug "store-1") is protected and never written.
 *  - any store with >= 1 published version is skipped.
 *  - each store is migrated via the same DB-layer `ensureDefaultStorefront`.
 *  - audit action uses the existing value "publish" + metadata marker (the
 *    live columns are VARCHAR, not ENUM; no migration needed).
 *  - note column (VARCHAR(255)) carries `legacy-migration:modern:<runId>`.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createConnection, type Connection } from "mysql2/promise";
import { ensureDefaultStorefront } from "../server/storefrontDb";
import {
  DEFAULT_MODERN_CONFIG,
  validateStorefrontConfig,
} from "../shared/storefront/storefrontConfig";

const ROOT = process.cwd();
const env = fs.readFileSync(path.join(ROOT, ".env"), "utf8");
const url = env
  .match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m)![1]
  .trim()
  .replace(/^['"]|['"]$/g, "");
process.env.DATABASE_URL = process.env.DATABASE_URL || url;

const args = process.argv.slice(2);
const hasFlag = (flag: string) => args.includes(flag);
const argValue = (flag: string): string | null => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const APPLY = hasFlag("--apply");
const ROLLBACK_RUN = argValue("--rollback-run");
const BACKUP_PATH = argValue("--backup");
const REPORT_PATH = argValue("--report");
const RUN_ID_ARG = argValue("--run-id");

const PROTECTED_IDS = new Set([30001]);
const PROTECTED_SLUGS = new Set(["store-1"]);

type StoreRow = {
  id: number;
  ownerId: number;
  name: string;
  slug: string;
  isActive: number | boolean;
  versionCount: number;
  latestVersion: number | null;
  latestTemplateKey: string | null;
  draftVersion: number | null;
  action:
    | "migrate"
    | "skip_protected"
    | "skip_has_versions";
  plannedNote: string | null;
  draftAction: "create_draft_v1" | "preserve_existing_draft" | "none";
};

const q = async <T = any>(
  conn: Connection,
  sql: string,
  values: unknown[] = []
): Promise<T[]> => {
  const [rows] = (await conn.query(sql, values)) as [any, unknown];
  return rows as T[];
};

const isProtected = (store: { id: number; slug: string }) =>
  PROTECTED_IDS.has(Number(store.id)) || PROTECTED_SLUGS.has(String(store.slug));

async function checksumStore1(conn: Connection) {
  const [storeRows] = await conn.query(
    "SELECT id, ownerId, name, slug, language, templateId, aiStyleConfig, isActive FROM stores WHERE id = 30001 OR slug = 'store-1' ORDER BY id"
  );
  const ids = (storeRows as any[]).map(row => Number(row.id));
  if (!ids.length) {
    return {
      hash: createHash("sha256").update("[]").digest("hex"),
      storeIds: [],
      versionCount: 0,
      latestVersion: null as number | null,
      draftVersion: null as number | null,
    };
  }
  const [versions] = await conn.query(
    "SELECT id, storeId, versionNumber, snapshotJson, sourceDraftVersion, note, publishedBy FROM storefront_versions WHERE storeId IN (?) ORDER BY storeId, versionNumber, id",
    [ids]
  );
  const [drafts] = await conn.query(
    "SELECT id, storeId, concurrencyVersion, configJson, updatedBy FROM storefront_drafts WHERE storeId IN (?) ORDER BY storeId, id",
    [ids]
  );
  const sortedVersions = [...(versions as any[])].sort(
    (a, b) => Number(b.versionNumber) - Number(a.versionNumber)
  );
  const hash = createHash("sha256")
    .update(JSON.stringify({ storeRows, versions, drafts }))
    .digest("hex");
  return {
    hash,
    storeIds: ids,
    versionCount: versions.length,
    latestVersion: sortedVersions[0]?.versionNumber ?? null,
    draftVersion: (drafts as any[])[0]?.concurrencyVersion ?? null,
  };
}

async function loadPlan(conn: Connection, plannedRunId: string) {
  const [stores] = await conn.query(
    "SELECT id, ownerId, name, slug, isActive FROM stores ORDER BY id"
  );
  const plan: StoreRow[] = [];
  for (const store of stores as any[]) {
    const [versionRows]: any = await conn.query(
      "SELECT versionNumber, snapshotJson FROM storefront_versions WHERE storeId = ? ORDER BY versionNumber DESC",
      [store.id]
    );
    const [draftRows]: any = await conn.query(
      "SELECT concurrencyVersion FROM storefront_drafts WHERE storeId = ? LIMIT 1",
      [store.id]
    );
    let latestTemplateKey: string | null = null;
    if (versionRows[0]) {
      try {
        latestTemplateKey = JSON.parse(versionRows[0].snapshotJson).templateKey ?? null;
      } catch {
        latestTemplateKey = null;
      }
    }
    const versionCount = versionRows.length;
    let action: StoreRow["action"];
    if (isProtected(store)) action = "skip_protected";
    else if (versionCount > 0) action = "skip_has_versions";
    else action = "migrate";
    plan.push({
      id: Number(store.id),
      ownerId: Number(store.ownerId),
      name: String(store.name),
      slug: String(store.slug),
      isActive: store.isActive,
      versionCount,
      latestVersion: versionRows[0]?.versionNumber ?? null,
      latestTemplateKey,
      draftVersion: draftRows[0]?.concurrencyVersion ?? null,
      action,
      plannedNote:
        action === "migrate" ? `legacy-migration:modern:${plannedRunId}` : null,
      draftAction:
        action !== "migrate"
          ? "none"
          : draftRows.length
            ? "preserve_existing_draft"
            : "create_draft_v1",
    });
  }
  return plan;
}

async function main() {
  const conn = await createConnection(url);
  try {
    if (ROLLBACK_RUN) {
      const runId = ROLLBACK_RUN;
      if (!/^[A-Za-z0-9._-]{4,80}$/.test(runId)) {
        throw new Error("invalid --rollback-run value");
      }
      const before = await checksumStore1(conn);
      const audits = await q<any>(
        conn,
        "SELECT id, storeId, metadataJson FROM storefront_audit_logs WHERE action = 'publish' AND metadataJson LIKE ?",
        [`%"runId":"${runId}"%`]
      );
      const targeted = audits.filter(row => {
        try {
          const meta = JSON.parse(row.metadataJson ?? "{}");
          return meta.source === "legacy_migration" && meta.runId === runId;
        } catch {
          return false;
        }
      });
      if (!targeted.length) {
        throw new Error(`no legacy_migration audit rows found for runId=${runId}`);
      }
      const validated = validateStorefrontConfig(DEFAULT_MODERN_CONFIG);
      if (!validated.ok) throw new Error("default Modern config invalid");
      const expectedDraft = JSON.stringify(validated.data);
      const rolledBack: number[] = [];
      const refused: Array<{ storeId: number; reason: string }> = [];
      for (const audit of targeted) {
        const storeId = Number(audit.storeId);
        const [storeRows] = await q<any>(
          conn,
          "SELECT id, slug, ownerId FROM stores WHERE id = ?",
          [storeId]
        );
        if (!storeRows.length || isProtected(storeRows[0])) {
          refused.push({ storeId, reason: "protected_or_missing" });
          continue;
        }
        const versions = await q<any>(
          conn,
          "SELECT id, versionNumber, note FROM storefront_versions WHERE storeId = ? ORDER BY versionNumber",
          [storeId]
        );
        const drafts = await q<any>(
          conn,
          "SELECT id, concurrencyVersion, configJson FROM storefront_drafts WHERE storeId = ?",
          [storeId]
        );
        if (
          versions.length !== 1 ||
          Number(versions[0].versionNumber) !== 1 ||
          versions[0].note !== `legacy-migration:modern:${runId}`
        ) {
          refused.push({ storeId, reason: "history_changed_after_migration" });
          continue;
        }
        if (
          drafts.length !== 1 ||
          Number(drafts[0].concurrencyVersion) !== 1 ||
          String(drafts[0].configJson) !== expectedDraft
        ) {
          refused.push({ storeId, reason: "draft_changed_after_migration" });
          continue;
        }
        await conn.query("START TRANSACTION");
        try {
          await conn.query(
            "DELETE FROM storefront_audit_logs WHERE storeId = ? AND action = 'publish' AND metadataJson LIKE ?",
            [storeId, `%"runId":"${runId}"%`]
          );
          await conn.query(
            "DELETE FROM storefront_versions WHERE storeId = ? AND versionNumber = 1 AND note = ?",
            [storeId, `legacy-migration:modern:${runId}`]
          );
          await conn.query("DELETE FROM storefront_drafts WHERE storeId = ?", [
            storeId,
          ]);
          await conn.query("COMMIT");
          rolledBack.push(storeId);
        } catch (error) {
          await conn.query("ROLLBACK");
          refused.push({
            storeId,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      }
      const after = await checksumStore1(conn);
      const store1Stable = before.hash === after.hash;
      console.log(
        JSON.stringify(
          {
            mode: "rollback-run",
            runId,
            rolledBack,
            refused,
            store1Checksum: { before: before.hash, after: after.hash, stable: store1Stable },
          },
          null,
          2
        )
      );
      if (!store1Stable || refused.length) process.exitCode = 1;
      return;
    }

    if (APPLY && !BACKUP_PATH) {
      throw new Error("--apply requires --backup <path-to-backup.sql>");
    }
    if (APPLY && BACKUP_PATH && !fs.existsSync(BACKUP_PATH)) {
      throw new Error(`backup file not found: ${BACKUP_PATH}`);
    }

    const runId =
      RUN_ID_ARG ||
      `legacy-${new Date().toISOString().replace(/[:.]/g, "-").replace(/Z$/, "Z")}`;
    if (!/^[A-Za-z0-9._-]{4,80}$/.test(runId)) {
      throw new Error("invalid runId");
    }

    const beforeChecksum = await checksumStore1(conn);
    const plan = await loadPlan(conn, runId);
    const candidates = plan.filter(row => row.action === "migrate");

    if (!APPLY) {
      const afterChecksum = await checksumStore1(conn);
      console.log("=== DRY RUN (no writes) — legacy -> Modern v1 ===");
      console.log(
        "storeId | slug | ownerId | active | versions | latest | draft | action | draftAction"
      );
      for (const row of plan) {
        console.log(
          `${row.id} | ${row.slug} | ${row.ownerId} | ${row.isActive} | ${row.versionCount} | ${row.latestVersion ?? "-"} (${row.latestTemplateKey ?? "-"}) | ${row.draftVersion ?? "-"} | ${row.action} | ${row.draftAction}`
        );
      }
      console.log(
        `candidates=${candidates.length} ids=[${candidates.map(r => r.id).join(", ")}]`
      );
      console.log(
        `store1Checksum before=${beforeChecksum.hash} after=${afterChecksum.hash} stable=${beforeChecksum.hash === afterChecksum.hash} version=${beforeChecksum.latestVersion} versions=${beforeChecksum.versionCount}`
      );
      const report = {
        mode: "dry-run",
        generatedAt: new Date().toISOString(),
        plannedRunId: runId,
        candidates: candidates.map(r => r.id),
        plan,
        store1Checksum: {
          before: beforeChecksum,
          after: afterChecksum,
          stable: beforeChecksum.hash === afterChecksum.hash,
        },
      };
      if (REPORT_PATH) fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report));
      if (beforeChecksum.hash !== afterChecksum.hash) process.exitCode = 1;
      return;
    }

    const startedAt = new Date().toISOString();
    const results: Array<{
      storeId: number;
      slug: string;
      created: boolean;
      versionNumber: number | null;
      draftCreated: boolean;
      note: string | null;
    }> = [];
    for (const row of candidates) {
      const res = await ensureDefaultStorefront(row.id, {
        source: "legacy_migration",
        note: `legacy-migration:modern:${runId}`,
        actorId: row.ownerId,
        actorRole: "owner",
        runId,
      });
      results.push({
        storeId: row.id,
        slug: row.slug,
        created: res.created,
        versionNumber: res.versionNumber,
        draftCreated: res.draftCreated,
        note: res.note,
      });
      console.log(
        `migrated store ${row.id} (${row.slug}) created=${res.created} version=${res.versionNumber} draftCreated=${res.draftCreated}`
      );
    }
    const afterChecksum = await checksumStore1(conn);
    const store1Stable = beforeChecksum.hash === afterChecksum.hash;
    const report = {
      mode: "apply",
      runId,
      startedAt,
      backupPath: BACKUP_PATH,
      candidates: candidates.map(r => r.id),
      results,
      store1Checksum: {
        before: beforeChecksum,
        after: afterChecksum,
        stable: store1Stable,
      },
    };
    if (REPORT_PATH) fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (!store1Stable) {
      console.error("store-1 checksum changed — investigate immediately");
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
}

main()
  .then(() => {
    const code = process.exitCode ?? 0;
    // Drizzle's internal pool is not exposed for closing; exit after flushing.
    setTimeout(() => process.exit(code), 100);
  })
  .catch(error => {
    console.error("FAILED:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
