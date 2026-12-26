import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { chromium, webkit } from "playwright";
import { SignJWT } from "jose";
import {
  ARTIFACTS_RUN_DIR,
  E2E_BASE_URL,
  E2E_PORT,
  ROOT,
  RUN_ID,
  RUN_SHORT,
  databaseUrl,
  ensureArtifactsDir,
} from "./config";
import {
  checksumStore1,
  cleanupE2eData,
  countStaleE2eLeftovers,
  createOwner,
  queryRows,
  sweepStaleE2eData,
  verifyCleanup,
} from "./db";
import { buildHeavyFixtures } from "./fixtures";
import { runPerformance } from "./perf";
import { runAllScenarios, type ScenarioResult } from "./scenarios";
import { startServer, type ServerHandle } from "./server";

async function createE2eSessionToken(owner: {
  openId: string;
  name: string;
  email?: string | null;
}) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required.");
  return new SignJWT({
    openId: owner.openId,
    email: owner.email ?? null,
    name: owner.name,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(Math.floor(Date.now() / 1000) + 60 * 60 * 6)
    .sign(new TextEncoder().encode(secret));
}

async function main() {
  const startedAt = Date.now();
  fs.mkdirSync(ARTIFACTS_RUN_DIR, { recursive: true });
  const results: ScenarioResult[] = [];
  let perfSummary: Awaited<ReturnType<typeof runPerformance>> | undefined;
  let perfError: string | undefined;
  let fatalError: string | undefined;
  let cleanupReport: Record<string, unknown> | undefined;
  let checksumBefore: Awaited<ReturnType<typeof checksumStore1>> | undefined;
  let checksumAfter: Awaited<ReturnType<typeof checksumStore1>> | undefined;
  let leftovers: Record<string, number> = {};
  let staleCleanup:
    | Awaited<ReturnType<typeof sweepStaleE2eData>>
    | undefined;
  let owner:
    | { id: number; openId: string; name: string; email: string }
    | undefined;
  let server: ServerHandle | undefined;
  let chromiumBrowser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  let webkitBrowser: Awaited<ReturnType<typeof webkit.launch>> | undefined;
  let conn: mysql.Pool | undefined;

  try {
    conn = mysql.createPool({
      uri: databaseUrl(),
      waitForConnections: true,
      connectionLimit: 4,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,
    });
    conn.on("error", error => {
      console.error("[e2e] db pool error:", error.message);
    });
    checksumBefore = await checksumStore1(conn);
    console.log(
      `[e2e] run=${RUN_ID} port=${E2E_PORT} base=${E2E_BASE_URL} artifacts=${ARTIFACTS_RUN_DIR}`
    );
    console.log(
      `[e2e] store-1 checksum before=${checksumBefore.hash.slice(0, 12)} versions=${checksumBefore.versionCount} products=${checksumBefore.productCount} orders=${checksumBefore.orderCount}`
    );
    staleCleanup = await sweepStaleE2eData(conn);
    if (
      staleCleanup.sweptOwners > 0 ||
      staleCleanup.sweptStores.length > 0 ||
      staleCleanup.skippedOwners.length > 0 ||
      staleCleanup.probeDirsRemoved > 0
    ) {
      console.log(
        `[e2e] stale leftovers swept: owners=${staleCleanup.sweptOwners} stores=${staleCleanup.sweptStores.length} ids=[${staleCleanup.sweptStores.map(s => s.id).join(",")}] probeDirs=${staleCleanup.probeDirsRemoved} skipped=${staleCleanup.skippedOwners.length}`
      );
      if (staleCleanup.skippedOwners.length > 0) {
        console.error(
          `[e2e] stale leftovers skipped: ${JSON.stringify(staleCleanup.skippedOwners)}`
        );
      }
    } else {
      console.log("[e2e] stale leftovers swept: none");
    }
    const perfMode: "dev" | "production" =
      process.env.E2E_PERF_MODE === "production" ? "production" : "dev";
    const skipScenarios =
      perfMode === "production" ||
      process.env.E2E_ONLY?.trim() === "__none__";
    console.log(`[e2e] perfMode=${perfMode} skipScenarios=${skipScenarios}`);
    owner = await createOwner(conn);
    if (perfMode === "dev") {
      server = await startServer({
        port: E2E_PORT,
        label: "head",
      });
    }
    if (!skipScenarios) {
      [chromiumBrowser, webkitBrowser] = await Promise.all([
        chromium.launch({
          args: [
            "--no-proxy-server",
            "--host-resolver-rules=MAP *.localtest.me 127.0.0.1, MAP localtest.me 127.0.0.1",
          ],
        }),
        webkit.launch(),
      ]);
      const fixtures = await buildHeavyFixtures();
      const token = await createE2eSessionToken(owner);
      const ctx = {
        conn,
        owner,
        token,
        ownerCookieHeader: `session=${token}`,
        baseUrl: E2E_BASE_URL,
        browsers: {
          chromium: chromiumBrowser,
          webkit: webkitBrowser,
        },
        fixtures,
        results,
      };
      await runAllScenarios(ctx);
    }
    for (const result of results) {
      console.log(
        `[e2e] ${result.ok ? "PASS" : "FAIL"} ${result.name} (${result.durationMs}ms)${result.error ? ` — ${result.error}` : ""}`
      );
    }
    try {
      if (process.env.E2E_SKIP_PERF === "1") {
        console.log("[e2e] perf skipped via E2E_SKIP_PERF=1");
      } else {
        perfSummary = await runPerformance({
          conn,
          ownerId: owner.id,
          mainServer: server,
          mode: perfMode,
        });
      }
    } catch (error) {
      perfError = error instanceof Error ? error.stack ?? error.message : String(error);
      console.error(`[e2e] PERF FAILED:\n${perfError}`);
      results.push({
        name: "PERF-CDP-before-after-and-ab",
        ok: false,
        durationMs: 0,
        error: perfError.split("\n")[0],
      });
    }
  } catch (error) {
    fatalError = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error(`[e2e] FATAL:\n${fatalError}`);
  } finally {
    for (const browser of [chromiumBrowser, webkitBrowser]) {
      if (browser) await browser.close().catch(() => {});
    }
    if (server) await server.stop().catch(() => {});
    if (conn && owner) {
      let cleanupAttempt = 0;
      while (cleanupAttempt < 5) {
        try {
          const ownedStores = await queryRows<{ id: number; slug: string }>(
            conn,
            "SELECT id, slug FROM stores WHERE ownerId = ? ORDER BY id",
            [owner.id]
          );
          const protectedHit = ownedStores.find(
            row => Number(row.id) === 30001 || row.slug === "store-1"
          );
          if (protectedHit) {
            throw new Error(
              `Refusing cleanup: e2e owner owns protected store ${JSON.stringify(protectedHit)}.`
            );
          }
          const nonE2eOwnedStores = ownedStores
            .filter(row => !String(row.slug).startsWith("e2e-"))
            .map(row => row.slug);
          const storeIds = ownedStores.map(row => Number(row.id));
          const probeDir = path.join(
            ROOT,
            "file_storage",
            `e2e-probe-${RUN_SHORT}`
          );
          const cleaned = await cleanupE2eData(
            conn,
            owner.id,
            storeIds,
            [probeDir]
          );
          leftovers = await verifyCleanup(conn, owner.id, storeIds, [probeDir]);
          const staleRemaining = await countStaleE2eLeftovers(conn);
          if (staleRemaining.stores > 0) {
            leftovers.stale_e2e_stores = staleRemaining.stores;
          }
          if (staleRemaining.users > 0) {
            leftovers.stale_e2e_users = staleRemaining.users;
          }
          checksumAfter = await checksumStore1(conn);
          const store1Unchanged =
            checksumBefore?.hash === checksumAfter.hash &&
            checksumBefore?.versionCount === checksumAfter.versionCount &&
            checksumBefore?.draftCount === checksumAfter.draftCount &&
            checksumBefore?.productCount === checksumAfter.productCount &&
            checksumBefore?.orderCount === checksumAfter.orderCount;
          cleanupReport = {
            cleanedStoreIds: storeIds,
            nonE2eOwnedStores,
            cleaned,
            leftovers,
            leftoverCount: Object.keys(leftovers).length,
            store1Unchanged,
            cleanupOk:
              Object.keys(leftovers).length === 0 && store1Unchanged === true,
          };
          console.log(
            `[e2e] cleanup stores=${storeIds.length} leftovers=${Object.keys(leftovers).length} store1Unchanged=${store1Unchanged}`
          );
          if (Object.keys(leftovers).length > 0) {
            console.error(`[e2e] LEFTOVERS: ${JSON.stringify(leftovers)}`);
          }
          if (!store1Unchanged) {
            console.error(
              `[e2e] store-1 checksum changed: before=${checksumBefore?.hash} after=${checksumAfter?.hash}`
            );
          }
          break;
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          const retryable =
            /ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|socket hang up|connection lost/i.test(
              message
            );
          if (!retryable || cleanupAttempt >= 4) {
            fatalError =
              (fatalError ? `${fatalError}\n` : "") +
              `cleanup: ${error instanceof Error ? error.stack ?? error.message : String(error)}`;
            console.error(`[e2e] CLEANUP ERROR:`, error);
            break;
          }
          cleanupAttempt += 1;
          console.log(
            `[e2e] cleanup retry ${cleanupAttempt}/4 after transient error: ${message.slice(0, 160)}`
          );
          await new Promise(resolve => setTimeout(resolve, 8000 * cleanupAttempt));
        }
      }
    }
    if (conn) await conn.end().catch(() => {});
  }

  const cleanupOk = Boolean(cleanupReport?.cleanupOk);
  const allPassed =
    !fatalError &&
    !perfError &&
    cleanupOk &&
    results.every(result => result.ok);
  const report = {
    runId: RUN_ID,
    port: E2E_PORT,
    baseUrl: E2E_BASE_URL,
    durationMs: Date.now() - startedAt,
    allPassed,
    fatalError: fatalError ?? null,
    perfError: perfError ?? null,
    scenarios: results,
    perf: perfSummary ?? null,
    staleCleanup: staleCleanup ?? null,
    cleanup: cleanupReport ?? null,
    checksumBefore: checksumBefore ?? null,
    checksumAfter: checksumAfter ?? null,
    leftovers,
  };
  fs.writeFileSync(
    path.join(ARTIFACTS_RUN_DIR, "results.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );
  console.log(
    `[e2e] finished: ${results.filter(r => r.ok).length}/${results.length} passed, cleanup=${cleanupOk}, fatal=${Boolean(fatalError)}, artifact=${path.join(ARTIFACTS_RUN_DIR, "results.json")}`
  );
  process.exitCode = allPassed ? 0 : 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
