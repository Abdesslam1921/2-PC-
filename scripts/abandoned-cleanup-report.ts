/**
 * Phase 7.6 — abandoned-orders cleanup report (DRY-RUN ONLY, read-only).
 *
 * Lists abandoned order rows per store and how many are older than the
 * configurable cutoff (default 30 days). It NEVER deletes or updates rows.
 *
 *   pnpm exec tsx scripts/abandoned-cleanup-report.ts
 *   pnpm exec tsx scripts/abandoned-cleanup-report.ts --days 30 --json
 */
import fs from "node:fs";
import path from "node:path";
import { createConnection } from "mysql2/promise";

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

const DAY_MS = 86_400_000;
const days = Math.max(0, Number(argValue("--days") ?? 30) || 30);
const asJson = hasFlag("--json");
const PROTECTED_STORE_IDS = new Set([30001]);

async function main() {
  const conn = await createConnection(url);
  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - days * DAY_MS);

    const [byStoreRows] = (await conn.query(
      `SELECT o.storeId AS storeId,
              s.name AS storeName,
              s.slug AS slug,
              COUNT(*) AS total,
              SUM(CASE WHEN o.createdAt < ? THEN 1 ELSE 0 END) AS olderThanCutoff,
              SUM(CASE WHEN o.createdAt >= ? THEN 1 ELSE 0 END) AS recent,
              MIN(o.createdAt) AS oldest,
              MAX(o.createdAt) AS newest
         FROM store_orders o
         LEFT JOIN stores s ON s.id = o.storeId
        WHERE o.fulfillmentStatus = 'abandoned'
        GROUP BY o.storeId, s.name, s.slug
        ORDER BY total DESC`,
      [cutoff, cutoff]
    )) as [any[], unknown];

    const [bucketRows] = (await conn.query(
      `SELECT
         SUM(CASE WHEN createdAt >= ? THEN 1 ELSE 0 END) AS last1d,
         SUM(CASE WHEN createdAt < ? AND createdAt >= ? THEN 1 ELSE 0 END) AS d1to7,
         SUM(CASE WHEN createdAt < ? AND createdAt >= ? THEN 1 ELSE 0 END) AS d7to30,
         SUM(CASE WHEN createdAt < ? AND createdAt >= ? THEN 1 ELSE 0 END) AS d30to90,
         SUM(CASE WHEN createdAt < ? THEN 1 ELSE 0 END) AS olderThan90d
       FROM store_orders
       WHERE fulfillmentStatus = 'abandoned'`,
      [
        new Date(now.getTime() - 1 * DAY_MS),
        new Date(now.getTime() - 1 * DAY_MS),
        new Date(now.getTime() - 7 * DAY_MS),
        new Date(now.getTime() - 7 * DAY_MS),
        new Date(now.getTime() - 30 * DAY_MS),
        new Date(now.getTime() - 30 * DAY_MS),
        new Date(now.getTime() - 90 * DAY_MS),
        new Date(now.getTime() - 90 * DAY_MS),
      ]
    )) as [any[], unknown];

    const [itemRows] = (await conn.query(
      `SELECT COUNT(*) AS items
         FROM store_order_items i
         INNER JOIN store_orders o ON o.id = i.orderId
        WHERE o.fulfillmentStatus = 'abandoned'`
    )) as [any[], unknown];

    const [sampleRows] = (await conn.query(
      `SELECT id, storeId, orderNumber, createdAt
         FROM store_orders
        WHERE fulfillmentStatus = 'abandoned' AND createdAt < ?
        ORDER BY createdAt ASC
        LIMIT 20`,
      [cutoff]
    )) as [any[], unknown];

    const byStore = (byStoreRows as any[]).map(row => ({
      storeId: Number(row.storeId),
      storeName: row.storeName ?? null,
      slug: row.slug ?? null,
      protected: PROTECTED_STORE_IDS.has(Number(row.storeId)),
      total: Number(row.total),
      olderThanCutoff: Number(row.olderThanCutoff),
      recent: Number(row.recent),
      oldest: row.oldest ? new Date(row.oldest).toISOString() : null,
      newest: row.newest ? new Date(row.newest).toISOString() : null,
    }));
    const totals = byStore.reduce(
      (acc, row) => ({
        abandonedOrders: acc.abandonedOrders + row.total,
        olderThanCutoff: acc.olderThanCutoff + row.olderThanCutoff,
        candidateOrdersExcludingProtected:
          acc.candidateOrdersExcludingProtected +
          (row.protected ? 0 : row.olderThanCutoff),
      }),
      {
        abandonedOrders: 0,
        olderThanCutoff: 0,
        candidateOrdersExcludingProtected: 0,
      }
    );
    const buckets = (bucketRows as any[])[0] ?? {};
    const report = {
      dryRun: true,
      readOnly: true,
      writesPerformed: 0,
      generatedAt: now.toISOString(),
      cutoff,
      cutoffDays: days,
      totals: {
        ...totals,
        abandonedItems: Number((itemRows as any[])[0]?.items ?? 0),
      },
      ageBuckets: {
        last1d: Number(buckets.last1d ?? 0),
        d1to7: Number(buckets.d1to7 ?? 0),
        d7to30: Number(buckets.d7to30 ?? 0),
        d30to90: Number(buckets.d30to90 ?? 0),
        olderThan90d: Number(buckets.olderThan90d ?? 0),
      },
      byStore,
      sampleCandidates: (sampleRows as any[]).map(row => ({
        id: Number(row.id),
        storeId: Number(row.storeId),
        orderNumber: row.orderNumber,
        createdAt: new Date(row.createdAt).toISOString(),
      })),
      note: "DRY-RUN only: no rows were deleted or updated. Actual cleanup requires explicit approval and a backup.",
    };

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(
        `Abandoned-orders cleanup report (DRY-RUN, read-only) — cutoff ${cutoff.toISOString()} (${days}d)`
      );
      console.log(
        `Totals: abandonedOrders=${report.totals.abandonedOrders} · olderThanCutoff=${report.totals.olderThanCutoff} · candidateExcludingProtected=${report.totals.candidateOrdersExcludingProtected} · abandonedItems=${report.totals.abandonedItems}`
      );
      console.log(
        `Age buckets: <1d=${report.ageBuckets.last1d} · 1-7d=${report.ageBuckets.d1to7} · 7-30d=${report.ageBuckets.d7to30} · 30-90d=${report.ageBuckets.d30to90} · >90d=${report.ageBuckets.olderThan90d}`
      );
      for (const row of report.byStore) {
        console.log(
          `  store ${row.storeId} (${row.slug ?? "?"})${row.protected ? " [PROTECTED]" : ""} — total=${row.total} · olderThanCutoff=${row.olderThanCutoff} · oldest=${row.oldest} · newest=${row.newest}`
        );
      }
      if (!report.byStore.length) console.log("  (no abandoned orders)");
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
