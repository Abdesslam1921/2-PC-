/**
 * LIVE integration check for the Call Center flush HTTP request.
 *
 * Starts a real Express + tRPC test server mounting the REAL `appRouter`
 * (superjson transformer), creates a dedicated probe owner/store/product/
 * agent/session/orders in the real database, then sends the exact request body
 * used by the client's keepalive flush:
 *
 *   POST /api/trpc/callCenter.updateOrderStatus
 *   {"json":{"token":"...","orderId":N,"fulfillmentStatus":"confirmed"}}
 *
 * It verifies the HTTP response and that the order status (and inventory
 * deduction) actually changed in the database.
 *
 * SAFETY: every row carries the dedicated `probesccflush` identity and is
 * created by this run; cleanup deletes exactly those rows and verifies zero
 * remain.
 *
 * Usage: pnpm exec tsx scripts/call-center-flush-check.ts
 */
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { createConnection, type Connection } from "mysql2/promise";

const ROOT = process.cwd();
const env = fs.readFileSync(path.join(ROOT, ".env"), "utf8");
const url = env
  .match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m)![1]
  .trim()
  .replace(/^['"]|['"]$/g, "");
process.env.DATABASE_URL = process.env.DATABASE_URL || url;

const { createCodOrder } = await import("../server/db");
const { appRouter } = await import("../server/routers");
const { createStoreWithDefaultStorefront } = await import(
  "../server/storeCreation"
);

const PROBE_PREFIX = "probesccflush-";
const RUN_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const PROBE_SLUG = `${PROBE_PREFIX}store-${RUN_ID}`;
const PROBE_OPEN_ID = `${PROBE_PREFIX}owner-${RUN_ID}`;
const PROBE_EMAIL = `${PROBE_OPEN_ID}@probe.invalid`;
const TOKEN = randomBytes(32).toString("hex");
const TOKEN_HASH = createHash("sha256").update(TOKEN).digest("hex");

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: boolean, detail = "") =>
  results.push({ name, ok, detail });

const connA: Connection = await createConnection(url);
let server: Server | undefined;
let probeStoreId: number | undefined;
let probeOwnerId: number | undefined;
let agentId = 0;
let productId = 0;
const orderIds: number[] = [];

const q = async (conn: Connection, sql: string, values: unknown[] = []) => {
  const [rows] = (await conn.query(sql, values)) as [any, unknown];
  return rows;
};

const isProbeStore = async (): Promise<boolean> => {
  if (!probeStoreId || !probeOwnerId) return false;
  const rows = await q(
    connA,
    "SELECT id, ownerId, slug FROM stores WHERE id = ?",
    [probeStoreId]
  );
  return (
    rows.length === 1 &&
    Number(rows[0].ownerId) === probeOwnerId &&
    String(rows[0].slug) === PROBE_SLUG
  );
};

const flush = async (
  port: number,
  orderId: number,
  fulfillmentStatus: "confirmed" | "cancelled",
  expectedStatus: string,
  expectedUpdatedAt: string,
  actionId: string,
  ageMs = 1000
) => {
  const response = await fetch(
    `http://127.0.0.1:${port}/api/trpc/callCenter.updateOrderStatus`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      keepalive: true,
      body: JSON.stringify({
        json: {
          token: TOKEN,
          orderId,
          fulfillmentStatus,
          expectedStatus,
          expectedUpdatedAt,
          actionId,
          ageMs,
        },
      }),
    }
  );
  const text = await response.text();
  return { response, text };
};

try {
  const ownerRes = await q(
    connA,
    `INSERT INTO users (openId, name, email, loginMethod, role)
     VALUES (?, 'CallCenter Flush Probe Owner', ?, 'probe', 'user')`,
    [PROBE_OPEN_ID, PROBE_EMAIL]
  );
  probeOwnerId = Number(ownerRes.insertId);
  const storeRow = await createStoreWithDefaultStorefront({
    ownerId: probeOwnerId,
    name: "CallCenter Flush Probe Store",
    slug: PROBE_SLUG,
    language: "dz-ar",
    isActive: true,
  });
  probeStoreId = storeRow.id;
  check(
    "probe store is dedicated (never a real store)",
    await isProbeStore(),
    `storeId=${probeStoreId} ownerId=${probeOwnerId}`
  );

  const productRes = await q(
    connA,
    `INSERT INTO store_products
       (ownerId, storeId, title, description, status, price, inventory,
        trackInventory, continueSelling, deliveryPricingMode)
     VALUES (?, ?, 'Flush Probe Product', '', 'active', '100.00', 10, 1, 0, 'manual')`,
    [probeOwnerId, probeStoreId]
  );
  productId = Number(productRes.insertId);

  const agentRes = await q(
    connA,
    `INSERT INTO call_center_agents
       (ownerId, storeId, name, email, passwordHash, enabled)
     VALUES (?, ?, 'Flush Probe Agent', ?, 'probe:hash', 1)`,
    [
      probeOwnerId,
      probeStoreId,
      `${PROBE_PREFIX}agent-${RUN_ID}@probe.invalid`,
    ]
  );
  agentId = Number(agentRes.insertId);
  await q(
    connA,
    `INSERT INTO call_center_sessions (agentId, tokenHash, expiresAt)
     VALUES (?, ?, ?)`,
    [agentId, TOKEN_HASH, new Date(Date.now() + 24 * 60 * 60 * 1000)]
  );

  const customer = (phone: string) => ({
    customerName: "Flush Probe Customer",
    customerPhone: phone,
    wilaya: "الجزائر",
    wilayaCode: "16",
    deliveryMethod: "home" as const,
    address: "Probe address",
  });
  const orderA = await createCodOrder(customer("0559910001"), [
    { productId, quantity: 1 },
  ]);
  const orderB = await createCodOrder(customer("0559910002"), [
    { productId, quantity: 1 },
  ]);
  orderIds.push(orderA.id, orderB.id);
  check(
    "probe orders start as new with inventory 10",
    (
      await q(
        connA,
        "SELECT fulfillmentStatus FROM store_orders WHERE id IN (?, ?)",
        [orderA.id, orderB.id]
      )
    ).every((row: { fulfillmentStatus: string }) => row.fulfillmentStatus === "new") &&
      Number(
        (
          await q(
            connA,
            "SELECT inventory FROM store_products WHERE id = ?",
            [productId]
          )
        )[0]?.inventory
      ) === 10
  );

  const app = express();
  app.use(express.json());
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext: ({ req, res }) => ({
        req,
        res,
        user: null,
        store: null,
        storeId: null,
      }),
    })
  );
  server = await new Promise<Server>(resolve => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  const port = (server.address() as AddressInfo).port;

  const stateRow = async (orderId: number) =>
    (
      await q(
        connA,
        `SELECT fulfillmentStatus,
                DATE_FORMAT(updatedAt, '%Y-%m-%dT%H:%i:%s.000Z') AS expectedUpdatedAt
           FROM store_orders WHERE id = ?`,
        [orderId]
      )
    )[0] as { fulfillmentStatus: string; expectedUpdatedAt: string };

  // 1) confirmed via the exact keepalive flush body
  const stateA = await stateRow(orderA.id);
  const confirmed = await flush(
    port,
    orderA.id,
    "confirmed",
    stateA.fulfillmentStatus,
    stateA.expectedUpdatedAt,
    `probe-confirm-${RUN_ID}`
  );
  let confirmedJson: any = null;
  try {
    confirmedJson = JSON.parse(confirmed.text);
  } catch {
    confirmedJson = null;
  }
  check(
    "flush confirmed: HTTP 200 and tRPC success",
    confirmed.response.status === 200 &&
      confirmedJson?.error == null &&
      confirmedJson?.result != null,
    `status=${confirmed.response.status} body=${confirmed.text.slice(0, 200)}`
  );
  const rowA = (
    await q(
      connA,
      "SELECT fulfillmentStatus, inventoryDeductedAt FROM store_orders WHERE id = ?",
      [orderA.id]
    )
  )[0];
  const stockAfterConfirm = Number(
    (
      await q(
        connA,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      )
    )[0]?.inventory
  );
  check(
    "flush confirmed: DB status is confirmed and inventory deducted once",
    rowA?.fulfillmentStatus === "confirmed" &&
      rowA?.inventoryDeductedAt != null &&
      stockAfterConfirm === 9,
    `status=${rowA?.fulfillmentStatus} deductedAt=${rowA?.inventoryDeductedAt} inventory=${stockAfterConfirm}`
  );

  // 2) cancelled via the same body shape
  const stateB = await stateRow(orderB.id);
  const cancelled = await flush(
    port,
    orderB.id,
    "cancelled",
    stateB.fulfillmentStatus,
    stateB.expectedUpdatedAt,
    `probe-cancel-${RUN_ID}`
  );
  let cancelledJson: any = null;
  try {
    cancelledJson = JSON.parse(cancelled.text);
  } catch {
    cancelledJson = null;
  }
  check(
    "flush cancelled: HTTP 200 and tRPC success",
    cancelled.response.status === 200 &&
      cancelledJson?.error == null &&
      cancelledJson?.result != null,
    `status=${cancelled.response.status} body=${cancelled.text.slice(0, 200)}`
  );
  const rowB = (
    await q(
      connA,
      "SELECT fulfillmentStatus, inventoryDeductedAt FROM store_orders WHERE id = ?",
      [orderB.id]
    )
  )[0];
  const stockAfterCancel = Number(
    (
      await q(
        connA,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      )
    )[0]?.inventory
  );
  check(
    "flush cancelled: DB status is cancelled without touching inventory",
    rowB?.fulfillmentStatus === "cancelled" &&
      rowB?.inventoryDeductedAt == null &&
      stockAfterCancel === 9,
    `status=${rowB?.fulfillmentStatus} deductedAt=${rowB?.inventoryDeductedAt} inventory=${stockAfterCancel}`
  );

  // 3) replaying the same confirmed action is a no-op (no extra stock deduction)
  const replay = await flush(
    port,
    orderA.id,
    "confirmed",
    "new",
    stateA.expectedUpdatedAt,
    `probe-confirm-${RUN_ID}`
  );
  const stockAfterReplay = Number(
    (
      await q(
        connA,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      )
    )[0]?.inventory
  );
  check(
    "replayed action: HTTP 200 no-op and inventory stays 9",
    replay.response.status === 200 && stockAfterReplay === 9,
    `status=${replay.response.status} inventory=${stockAfterReplay}`
  );

  // 4) stale expected status that is not the target → HTTP 409 conflict
  const conflict = await flush(
    port,
    orderB.id,
    "confirmed",
    "new",
    stateB.expectedUpdatedAt,
    `probe-conflict-${RUN_ID}`
  );
  const rowBConflict = await stateRow(orderB.id);
  check(
    "stale action: HTTP 409 and current status stays cancelled",
    conflict.response.status === 409 &&
      rowBConflict.fulfillmentStatus === "cancelled",
    `status=${conflict.response.status} db=${rowBConflict.fulfillmentStatus}`
  );

  // 5) expired action is rejected before the DB transaction
  const expired = await flush(
    port,
    orderA.id,
    "cancelled",
    "confirmed",
    stateA.expectedUpdatedAt,
    `probe-expired-${RUN_ID}`,
    15 * 60 * 1000 + 1
  );
  check(
    "expired action (ageMs > 15m): HTTP 400",
    expired.response.status === 400,
    `status=${expired.response.status}`
  );
} catch (error) {
  check(
    "live Call Center flush integration completed",
    false,
    error instanceof Error ? error.message : String(error)
  );
} finally {
  if (server) {
    await new Promise<void>(resolve => server!.close(() => resolve()));
  }
  const cleanupAllowed = await isProbeStore().catch(() => false);
  if (!cleanupAllowed) {
    check(
      "cleanup skipped: probe store guard failed (no real row touched)",
      !probeStoreId && !probeOwnerId,
      probeStoreId ? `storeId=${probeStoreId}` : "nothing created"
    );
  } else {
    const ids = orderIds.length ? orderIds : [0];
    await q(connA, "DELETE FROM order_shipments WHERE order_id IN (?)", [ids]);
    await q(connA, "DELETE FROM order_profits WHERE order_id IN (?)", [ids]);
    await q(connA, "DELETE FROM order_returns WHERE order_id IN (?)", [ids]);
    await q(connA, "DELETE FROM store_order_items WHERE orderId IN (?)", [ids]);
    await q(connA, "DELETE FROM store_orders WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM store_products WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM call_center_sessions WHERE tokenHash = ?", [
      TOKEN_HASH,
    ]);
    await q(connA, "DELETE FROM call_center_agent_products WHERE agentId = ?", [
      agentId || 0,
    ]);
    await q(connA, "DELETE FROM call_center_agents WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM call_center_settings WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM storefront_audit_logs WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM storefront_versions WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM storefront_drafts WHERE storeId = ?", [
      probeStoreId,
    ]);
    await q(connA, "DELETE FROM stores WHERE id = ? AND slug = ?", [
      probeStoreId,
      PROBE_SLUG,
    ]);
    await q(connA, "DELETE FROM users WHERE id = ? AND openId = ?", [
      probeOwnerId,
      PROBE_OPEN_ID,
    ]);

    const leftovers: Record<string, number> = {};
    leftovers.orders = Number(
      (
        await q(connA, "SELECT COUNT(*) n FROM store_orders WHERE storeId = ?", [
          probeStoreId,
        ])
      )[0].n
    );
    leftovers.items = Number(
      (
        await q(
          connA,
          "SELECT COUNT(*) n FROM store_order_items WHERE orderId IN (?)",
          [ids]
        )
      )[0].n
    );
    leftovers.products = Number(
      (
        await q(connA, "SELECT COUNT(*) n FROM store_products WHERE storeId = ?", [
          probeStoreId,
        ])
      )[0].n
    );
    leftovers.agents = Number(
      (
        await q(
          connA,
          "SELECT COUNT(*) n FROM call_center_agents WHERE storeId = ?",
          [probeStoreId]
        )
      )[0].n
    );
    leftovers.sessions = Number(
      (
        await q(
          connA,
          "SELECT COUNT(*) n FROM call_center_sessions WHERE tokenHash = ?",
          [TOKEN_HASH]
        )
      )[0].n
    );
    leftovers.store = Number(
      (
        await q(connA, "SELECT COUNT(*) n FROM stores WHERE id = ?", [
          probeStoreId,
        ])
      )[0].n
    );
    leftovers.owner = Number(
      (
        await q(connA, "SELECT COUNT(*) n FROM users WHERE id = ?", [
          probeOwnerId,
        ])
      )[0].n
    );
    check(
      "zero probe rows remain (cleanup verified)",
      Object.values(leftovers).every(value => value === 0),
      JSON.stringify(leftovers)
    );
  }
  await connA.end();
}

let passed = 0;
for (const result of results) {
  if (result.ok) passed += 1;
  console.log(
    `${result.ok ? "PASS" : "FAIL"}: ${result.name}${
      result.detail ? ` (${result.detail})` : ""
    }`
  );
}
console.log(`${passed}/${results.length} PASS`);
process.exit(passed === results.length ? 0 : 1);
