/**
 * Phase 7.6 — storefront version-retention report (DRY-RUN ONLY, read-only).
 *
 * Uses the pure `planStorefrontRetention` policy to show, per store, which
 * published versions would be kept and which are prune candidates. It NEVER
 * deletes or updates any version, draft or audit row.
 *
 *   pnpm exec tsx scripts/storefront-retention-report.ts
 *   pnpm exec tsx scripts/storefront-retention-report.ts --json
 *   pnpm exec tsx scripts/storefront-retention-report.ts --max-versions 200 --min-keep 50 --max-age-days 365
 */
import fs from "node:fs";
import path from "node:path";
import { createConnection } from "mysql2/promise";
import { planStorefrontRetention } from "../server/storefrontRetention";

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
  const index = args.indexOf(flag);
  return index >= 0 && args[index + 1] ? args[index + 1] : null;
};

const asJson = hasFlag("--json");
const maxVersions = argValue("--max-versions");
const minKeep = argValue("--min-keep");
const maxAgeDays = argValue("--max-age-days");
const policy: {
  maxVersionsPerStore?: number;
  minVersionsToKeep?: number;
  maxAgeDays?: number | null;
} = {};
if (maxVersions !== null) policy.maxVersionsPerStore = Number(maxVersions);
if (minKeep !== null) policy.minVersionsToKeep = Number(minKeep);
if (maxAgeDays !== null) policy.maxAgeDays = Number(maxAgeDays);

async function main() {
  const conn = await createConnection(url);
  try {
    const [storeRows] = (await conn.query(
      "SELECT id, name, slug FROM stores ORDER BY id"
    )) as [any[], unknown];

    const stores: Array<{
      storeId: number;
      storeName: string | null;
      slug: string | null;
      totalVersions: number;
      currentPublishedVersion: number | null;
      keepCount: number;
      pruneCount: number;
      protectedVersions: number[];
      pruneCandidates: number[];
      pruneSnapshotBytes: number;
      policy: { maxVersionsPerStore: number; minVersionsToKeep: number; maxAgeDays: number | null };
    }> = [];

    for (const store of storeRows as any[]) {
      const [versionRows] = (await conn.query(
        `SELECT versionNumber, publishedAt, CHAR_LENGTH(snapshotJson) AS snapshotLength
           FROM storefront_versions
          WHERE storeId = ?
          ORDER BY versionNumber DESC`,
        [store.id]
      )) as [any[], unknown];
      const versions = (versionRows as any[]).map(row => ({
        versionNumber: Number(row.versionNumber),
        publishedAt: row.publishedAt,
        bytes: Number(row.snapshotLength ?? 0),
      }));
      const currentPublishedVersion =
        versions.length > 0 ? versions[0].versionNumber : null;
      const plan = planStorefrontRetention({
        versions: versions.map(({ versionNumber, publishedAt }) => ({
          versionNumber,
          publishedAt,
        })),
        currentPublishedVersion,
        policy,
      });
      const pruneSet = new Set(plan.prune);
      stores.push({
        storeId: Number(store.id),
        storeName: store.name ?? null,
        slug: store.slug ?? null,
        totalVersions: plan.totalVersions,
        currentPublishedVersion,
        keepCount: plan.keep.length,
        pruneCount: plan.prune.length,
        protectedVersions: plan.protectedVersions,
        pruneCandidates: plan.prune.sort((a, b) => a - b),
        pruneSnapshotBytes: versions
          .filter(row => pruneSet.has(row.versionNumber))
          .reduce((sum, row) => sum + row.bytes, 0),
        policy: plan.policy,
      });
    }

    const [auditRows] = (await conn.query(
      "SELECT COUNT(*) AS total FROM storefront_audit_logs"
    )) as [any[], unknown];
    const [draftRows] = (await conn.query(
      "SELECT COUNT(*) AS total FROM storefront_drafts"
    )) as [any[], unknown];

    const totals = stores.reduce(
      (acc, row) => ({
        stores: acc.stores + 1,
        storesWithVersions: acc.storesWithVersions + (row.totalVersions > 0 ? 1 : 0),
        versions: acc.versions + row.totalVersions,
        keep: acc.keep + row.keepCount,
        pruneCandidates: acc.pruneCandidates + row.pruneCount,
        pruneSnapshotBytes: acc.pruneSnapshotBytes + row.pruneSnapshotBytes,
      }),
      {
        stores: 0,
        storesWithVersions: 0,
        versions: 0,
        keep: 0,
        pruneCandidates: 0,
        pruneSnapshotBytes: 0,
      }
    );

    const report = {
      dryRun: true,
      readOnly: true,
      writesPerformed: 0,
      generatedAt: new Date().toISOString(),
      policy: stores[0]?.policy ?? null,
      totals: {
        ...totals,
        drafts: Number((draftRows as any[])[0]?.total ?? 0),
        auditLogs: Number((auditRows as any[])[0]?.total ?? 0),
      },
      stores,
      note: "DRY-RUN only: no versions/drafts/audit rows were deleted or updated. Actual pruning requires explicit approval, backup and an audited operator step.",
    };

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(
        `Storefront version-retention report (DRY-RUN, read-only) — ${report.generatedAt}`
      );
      if (report.policy) {
        console.log(
          `Policy: maxVersionsPerStore=${report.policy.maxVersionsPerStore} · minVersionsToKeep=${report.policy.minVersionsToKeep} · maxAgeDays=${report.policy.maxAgeDays ?? "null"}`
        );
      }
      console.log(
        `Totals: stores=${totals.stores} · storesWithVersions=${totals.storesWithVersions} · versions=${totals.versions} · keep=${totals.keep} · pruneCandidates=${totals.pruneCandidates} · pruneSnapshotBytes=${totals.pruneSnapshotBytes}`
      );
      for (const row of stores) {
        console.log(
          `  store ${row.storeId} (${row.slug ?? "?"}) — versions=${row.totalVersions} · current=${row.currentPublishedVersion ?? "-"} · keep=${row.keepCount} · prune=${row.pruneCount}${row.pruneCount ? ` [${row.pruneCandidates.slice(0, 10).join(",")}${row.pruneCount > 10 ? ",…" : ""}]` : ""} · pruneBytes=${row.pruneSnapshotBytes}`
        );
      }
      console.log(report.note);
    }
  } finally {
    await conn.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
