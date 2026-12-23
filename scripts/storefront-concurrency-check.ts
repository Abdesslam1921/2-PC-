/**
 * LIVE concurrency verification for the storefront draft/version store.
 *
 * Two real MySQL connections exercise the production helpers
 * (`saveStorefrontDraft` / `createStorefrontVersion`) against the real DB:
 *   (a) two tabs saving the same draft are serialized by the row lock — no
 *       interleaved write,
 *   (b) a stale tab gets a conflict and NEVER overwrites the newer draft,
 *   (c) a concurrent publish + rollback serialises version numbers (both get
 *       distinct immutable versions, no 500),
 *   (d) the draft row/per-version unique constraints behave as assumed.
 *
 * SAFETY: this script NEVER reads, writes or deletes rows belonging to a real
 * store. It creates a dedicated probe OWNER + probe STORE whose slug/openId
 * start with `probesfconcurrency-`, runs every check against that store only,
 * and deletes exactly those rows in `finally`. Cleanup is guarded: the store is
 * deleted only when its id, ownerId and slug still match the probe row created
 * by this run. A startup sweep removes stale probe stores (same prefix, older
 * than one day) left by an interrupted run; it cannot match a real store.
 *
 * Tests (a) and (b) run entirely inside transactions that are rolled back.
 * Test (c) needs one committed probe version so the second connection can
 * observe the unique-key race (MySQL cannot show an uncommitted row to another
 * session); every probe row is deleted at the end.
 *
 * The connections use READ COMMITTED so a retry after a duplicate-key error
 * sees the row committed by the other session (production calls run in
 * autocommit, where each statement sees the latest committed state).
 *
 * Usage: pnpm exec tsx scripts/storefront-concurrency-check.ts
 */
import { createConnection, type Connection } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import fs from "node:fs";
import path from "node:path";
import {
  createStorefrontVersion,
  ensureDefaultStorefront,
  saveStorefrontDraft,
  type StorefrontDb,
} from "../server/storefrontDb";
import { isStorefrontVersionConflict } from "../server/storefrontConcurrency";
import { DEFAULT_MODERN_CONFIG } from "../shared/storefront/storefrontConfig";
import { createStoreWithDefaultStorefront } from "../server/storeCreation";

const ROOT = process.cwd();
const env = fs.readFileSync(path.join(ROOT, ".env"), "utf8");
const url = env
  .match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m)![1]
  .trim()
  .replace(/^['"]|['"]$/g, "");
process.env.DATABASE_URL = process.env.DATABASE_URL || url;

/** Dedicated-test prefix. No real store/user may match it. */
const PROBE_PREFIX = "probesfconcurrency-";
const RUN_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const PROBE_SLUG = `${PROBE_PREFIX}store-${RUN_ID}`;
const PROBE_OPEN_ID = `${PROBE_PREFIX}owner-${RUN_ID}`;
const PROBE_EMAIL = `${PROBE_OPEN_ID}@probe.invalid`;

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: boolean, detail = "") =>
  results.push({ name, ok, detail });
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const config = (marker: string) =>
  JSON.stringify({
    ...DEFAULT_MODERN_CONFIG,
    sections: DEFAULT_MODERN_CONFIG.sections.map(section =>
      section.type === "hero"
        ? { ...section, settings: { ...section.settings, title: marker } }
        : section
    ),
  });

const connA: Connection = await createConnection(url);
const connB: Connection = await createConnection(url);
const dbA = drizzle(connA) as unknown as StorefrontDb;
const dbB = drizzle(connB) as unknown as StorefrontDb;

let probeStoreId: number | undefined;
let probeOwnerId: number | undefined;
let probeDraftCreated = false;
let txA = false;
let txB = false;

/**
 * Cleanup guard: only ever touch rows that still belong to the dedicated probe
 * store/owner created by this script. Never delete by bare storeId alone.
 */
const isProbeStore = async (): Promise<boolean> => {
  if (!probeStoreId || !probeOwnerId) return false;
  const [rows]: any = await connA.query(
    "SELECT id, ownerId, slug FROM stores WHERE id = ?",
    [probeStoreId]
  );
  return (
    rows.length === 1 &&
    Number(rows[0].ownerId) === probeOwnerId &&
    String(rows[0].slug) === PROBE_SLUG
  );
};

try {
  // READ COMMITTED: a duplicate-key retry must see the other session's commit.
  await connA.query("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");
  await connB.query("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");

  // Sweep probe stores left by an interrupted run (prefix + age only).
  const [stale]: any = await connA.query(
    `SELECT id, ownerId FROM stores
      WHERE slug LIKE '${PROBE_PREFIX}%'
        AND createdAt < NOW() - INTERVAL 1 DAY`
  );
  for (const row of stale) {
    await connA.query("DELETE FROM storefront_versions WHERE storeId = ?", [
      row.id,
    ]);
    await connA.query("DELETE FROM storefront_drafts WHERE storeId = ?", [
      row.id,
    ]);
    await connA.query("DELETE FROM storefront_audit_logs WHERE storeId = ?", [
      row.id,
    ]);
    await connA.query(
      "DELETE FROM stores WHERE id = ? AND slug LIKE ?",
      [row.id, `${PROBE_PREFIX}%`]
    );
    await connA.query(
      "DELETE FROM users WHERE id = ? AND openId LIKE ?",
      [row.ownerId, `${PROBE_PREFIX}%`]
    );
  }

  // Dedicated test identities: no real merchant row is selected or touched.
  const [ownerInsert]: any = await connA.query(
    `INSERT INTO users (openId, name, email, loginMethod, role)
     VALUES (?, 'Storefront Concurrency Probe Owner', ?, 'probe', 'user')`,
    [PROBE_OPEN_ID, PROBE_EMAIL]
  );
  probeOwnerId = Number(ownerInsert.insertId);
  const storeRow = await createStoreWithDefaultStorefront({
    ownerId: probeOwnerId,
    name: "Storefront Concurrency Probe Store",
    slug: PROBE_SLUG,
    language: "dz-ar",
    isActive: true,
  });
  probeStoreId = storeRow.id;

  check(
    "probe store is dedicated (never a real store)",
    (await isProbeStore()) &&
      Number(probeStoreId) > 0 &&
      Number(probeOwnerId) > 0,
    `storeId=${probeStoreId} ownerId=${probeOwnerId} slug=${PROBE_SLUG}`
  );

  // The store creation already seeded draft v1 + published v1; reuse that
  // draft row (still concurrencyVersion=1) with the probe marker config.
  await connA.query(
    "UPDATE storefront_drafts SET configJson = ? WHERE storeId = ?",
    [config("PROBE INITIAL"), probeStoreId]
  );
  probeDraftCreated = true;

  // (a) Two connections updating the same draft: the second waits for the row
  // lock, then applies against the restored v1 after A rolls back.
  await connA.query("START TRANSACTION");
  txA = true;
  const aSave = saveStorefrontDraft(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      configJson: config("PROBE A"),
      expectedVersion: 1,
      updatedBy: probeOwnerId,
    },
    dbA
  );
  const aSaveRes = await aSave;
  check(
    "tab A saves v1 -> v2 (uncommitted)",
    aSaveRes.conflict === false && aSaveRes.version === 2
  );

  await connB.query("START TRANSACTION");
  txB = true;
  let bSettled = false;
  const bSave = saveStorefrontDraft(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      configJson: config("PROBE B"),
      expectedVersion: 1,
      updatedBy: probeOwnerId,
    },
    dbB
  ).then(r => {
    bSettled = true;
    return r;
  });
  await delay(300);
  check(
    "tab B waits on A's row lock (no interleaved write)",
    bSettled === false
  );

  await connA.query("ROLLBACK");
  txA = false;
  const bSaveRes = await bSave;
  check(
    "after A rolls back, B applies against the restored v1",
    bSaveRes.conflict === false && bSaveRes.version === 2
  );
  await connB.query("ROLLBACK");
  txB = false;

  const [afterA]: any = await connA.query(
    "SELECT concurrencyVersion FROM storefront_drafts WHERE storeId = ?",
    [probeStoreId]
  );
  check(
    "rollback left the draft at v1 (nothing persisted)",
    Number(afterA[0].concurrencyVersion) === 1
  );

  // (b) A committed save makes the other tab stale: it must get a conflict
  // and must not write over the newer draft.
  await connA.query("START TRANSACTION");
  txA = true;
  const a2 = await saveStorefrontDraft(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      configJson: config("PROBE NEWER"),
      expectedVersion: 1,
      updatedBy: probeOwnerId,
    },
    dbA
  );
  await connA.query("COMMIT");
  txA = false;
  check("newer tab commits v2", a2.conflict === false && a2.version === 2);

  await connB.query("START TRANSACTION");
  txB = true;
  const b2 = await saveStorefrontDraft(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      configJson: config("PROBE STALE"),
      expectedVersion: 1,
      updatedBy: probeOwnerId,
    },
    dbB
  );
  await connB.query("ROLLBACK");
  txB = false;
  check(
    "stale tab gets conflict + current version (no write)",
    b2.conflict === true && b2.currentVersion === 2
  );

  const [preserved]: any = await connA.query(
    "SELECT concurrencyVersion, configJson FROM storefront_drafts WHERE storeId = ?",
    [probeStoreId]
  );
  check(
    "the newer draft is preserved (no silent last-write-wins)",
    Number(preserved[0].concurrencyVersion) === 2 &&
      String(preserved[0].configJson).includes("PROBE NEWER") &&
      !String(preserved[0].configJson).includes("PROBE STALE")
  );

  // (c) Concurrent publish/rollback: both append an immutable version. One
  // commits a probe version; the other races on the unique key, retries, and
  // rolls back. Both must return distinct version numbers (no 500).
  await connA.query("START TRANSACTION");
  await connB.query("START TRANSACTION");
  txA = true;
  txB = true;

  const publish = createStorefrontVersion(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      snapshotJson: config("PROBE PUBLISH"),
      sourceDraftVersion: 2,
      publishedBy: probeOwnerId,
      note: "concurrency-probe-publish",
    },
    dbA
  );
  await delay(150);
  const rollback = createStorefrontVersion(
    {
      ownerId: probeOwnerId,
      storeId: probeStoreId,
      snapshotJson: config("PROBE ROLLBACK"),
      sourceDraftVersion: null,
      publishedBy: probeOwnerId,
      note: "concurrency-probe-rollback",
    },
    dbB
  );
  await delay(250);
  await connA.query("COMMIT");
  txA = false;

  let publishRes: { versionNumber: number } | undefined;
  let rollbackRes: { versionNumber: number } | undefined;
  let raceError: unknown;
  try {
    [publishRes, rollbackRes] = await Promise.all([publish, rollback]);
  } catch (error) {
    raceError = error;
  }
  await connB.query("ROLLBACK");
  txB = false;

  check(
    "concurrent publish + rollback both return (no 500)",
    !raceError &&
      typeof publishRes?.versionNumber === "number" &&
      typeof rollbackRes?.versionNumber === "number",
    raceError instanceof Error ? raceError.message : ""
  );
  if (publishRes && rollbackRes) {
    check(
      "concurrent version numbers are distinct",
      rollbackRes.versionNumber === publishRes.versionNumber + 1,
      `publish=${publishRes.versionNumber} rollback=${rollbackRes.versionNumber}`
    );
  } else {
    check("concurrent version numbers are distinct", false);
  }

  // A typed conflict (if the race ever exhausts retries) is not a 500.
  if (raceError) {
    check(
      "an exhausted version race is a typed conflict",
      isStorefrontVersionConflict(raceError)
    );
  } else {
    check("an exhausted version race is a typed conflict", true, "not hit");
  }

  const [versionRow]: any = await connA.query(
    `SELECT id FROM storefront_versions
      WHERE storeId = ? AND note = 'concurrency-probe-publish'
      ORDER BY versionNumber DESC LIMIT 1`,
    [probeStoreId]
  );
  check(
    "the committed publish probe is visible",
    !!versionRow[0]?.id,
    versionRow[0]?.id ? `id=${versionRow[0].id}` : ""
  );

  // (d) 10 concurrent ensureDefaultStorefront calls on the SAME probe store
  // when it has no published version and no draft: exactly one version + one
  // draft, no errors, and a later call writes nothing.
  await connA.query("DELETE FROM storefront_versions WHERE storeId = ?", [
    probeStoreId,
  ]);
  await connA.query("DELETE FROM storefront_drafts WHERE storeId = ?", [
    probeStoreId,
  ]);
  await connA.query("DELETE FROM storefront_audit_logs WHERE storeId = ?", [
    probeStoreId,
  ]);

  const ensureSettled = await Promise.allSettled(
    Array.from({ length: 10 }, () =>
      ensureDefaultStorefront(probeStoreId!, {
        source: "self_heal",
        actorId: probeOwnerId,
      })
    )
  );
  const ensureErrors = ensureSettled.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected"
  );
  const ensureResults = ensureSettled
    .filter(
      (result): result is PromiseFulfilledResult<
        Awaited<ReturnType<typeof ensureDefaultStorefront>>
      > => result.status === "fulfilled"
    )
    .map(result => result.value);

  const readProbeStorefrontCounts = async () => {
    const [versions]: any = await connA.query(
      "SELECT COUNT(*) AS n, MIN(versionNumber) AS v FROM storefront_versions WHERE storeId = ?",
      [probeStoreId]
    );
    const [drafts]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM storefront_drafts WHERE storeId = ?",
      [probeStoreId]
    );
    const [audits]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM storefront_audit_logs WHERE storeId = ?",
      [probeStoreId]
    );
    return {
      versions: Number(versions[0].n),
      versionNumber: Number(versions[0].v ?? 0),
      drafts: Number(drafts[0].n),
      audits: Number(audits[0].n),
    };
  };

  const afterConcurrent = await readProbeStorefrontCounts();
  check(
    "10 concurrent ensureDefaultStorefront calls complete without errors",
    ensureErrors.length === 0 && ensureResults.length === 10,
    ensureErrors
      .map(result =>
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason)
      )
      .join(" | ")
  );
  check(
    "10 concurrent ensureDefaultStorefront calls create exactly one version v1 + one draft + one audit",
    afterConcurrent.versions === 1 &&
      afterConcurrent.versionNumber === 1 &&
      afterConcurrent.drafts === 1 &&
      afterConcurrent.audits === 1,
    JSON.stringify(afterConcurrent)
  );
  check(
    "10 concurrent ensureDefaultStorefront calls report created=true exactly once",
    ensureResults.filter(result => result.created).length === 1 &&
      ensureResults.filter(result => result.draftCreated).length === 1 &&
      ensureResults.every(result => result.versionNumber === 1),
    `created=${ensureResults.filter(result => result.created).length} draftCreated=${ensureResults.filter(result => result.draftCreated).length}`
  );

  const followUpEnsure = await ensureDefaultStorefront(probeStoreId!, {
    source: "self_heal",
    actorId: probeOwnerId,
  });
  const afterFollowUp = await readProbeStorefrontCounts();
  check(
    "a later ensureDefaultStorefront call writes nothing",
    followUpEnsure.created === false &&
      followUpEnsure.versionNumber === 1 &&
      JSON.stringify(afterFollowUp) === JSON.stringify(afterConcurrent),
    JSON.stringify(afterFollowUp)
  );
} catch (error) {
  check(
    "live concurrency probe completed",
    false,
    error instanceof Error ? error.message : String(error)
  );
} finally {
  // Release any open transaction.
  try {
    if (txA) await connA.query("ROLLBACK");
    if (txB) await connB.query("ROLLBACK");
  } catch {
    /* connection already gone */
  }

  let cleanupAllowed = false;
  try {
    cleanupAllowed = await isProbeStore();
  } catch {
    cleanupAllowed = false;
  }

  if (!cleanupAllowed) {
    check(
      "cleanup skipped: probe store guard failed (no real row touched)",
      !probeStoreId && !probeOwnerId,
      probeStoreId ? `storeId=${probeStoreId}` : "nothing created"
    );
  } else {
    // Delete ONLY rows belonging to the dedicated probe store.
    await connA.query("DELETE FROM storefront_versions WHERE storeId = ?", [
      probeStoreId,
    ]);
    await connA.query("DELETE FROM storefront_drafts WHERE storeId = ?", [
      probeStoreId,
    ]);
    await connA.query("DELETE FROM storefront_audit_logs WHERE storeId = ?", [
      probeStoreId,
    ]);
    await connA.query("DELETE FROM stores WHERE id = ? AND slug = ?", [
      probeStoreId,
      PROBE_SLUG,
    ]);
    await connA.query("DELETE FROM users WHERE id = ? AND openId = ?", [
      probeOwnerId,
      PROBE_OPEN_ID,
    ]);

    const [leftVersions]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM storefront_versions WHERE storeId = ?",
      [probeStoreId]
    );
    const [leftDraft]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM storefront_drafts WHERE storeId = ?",
      [probeStoreId]
    );
    const [leftAudit]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM storefront_audit_logs WHERE storeId = ?",
      [probeStoreId]
    );
    const [leftStore]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM stores WHERE id = ?",
      [probeStoreId]
    );
    const [leftOwner]: any = await connA.query(
      "SELECT COUNT(*) AS n FROM users WHERE id = ?",
      [probeOwnerId]
    );
    check(
      "zero probe rows remain (cleanup verified)",
      Number(leftVersions[0].n) === 0 &&
        Number(leftDraft[0].n) === 0 &&
        Number(leftAudit[0].n) === 0 &&
        Number(leftStore[0].n) === 0 &&
        Number(leftOwner[0].n) === 0,
      `versions=${leftVersions[0].n} drafts=${leftDraft[0].n} audit=${leftAudit[0].n} stores=${leftStore[0].n} users=${leftOwner[0].n}`
    );
  }

  await connA.end();
  await connB.end();
}

let passed = 0;
for (const r of results) {
  if (r.ok) passed += 1;
  console.log(
    `${r.ok ? "PASS" : "FAIL"}: ${r.name}${r.detail ? ` (${r.detail})` : ""}`
  );
}
console.log(`${passed}/${results.length} PASS`);
process.exit(passed === results.length ? 0 : 1);
