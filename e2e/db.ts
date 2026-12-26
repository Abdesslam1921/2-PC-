import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes, scryptSync } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DEFAULT_MODERN_CONFIG } from "../shared/storefront/storefrontConfig";
import {
  OWNER_EMAIL,
  OWNER_NAME,
  OWNER_OPEN_ID,
  ROOT,
  RUN_SHORT,
  databaseUrl,
} from "./config";

export type E2eStore = {
  id: number;
  ownerId: number;
  name: string;
  slug: string;
};

function isTransientDbError(error: unknown) {
  const code = String((error as { code?: string } | null)?.code ?? "");
  const message = String(
    error instanceof Error ? error.message : (error as { message?: string })?.message ?? error
  );
  return (
    [
      "ETIMEDOUT",
      "ECONNRESET",
      "EPIPE",
      "ENOTFOUND",
      "EAI_AGAIN",
      "PROTOCOL_CONNECTION_LOST",
    ].includes(code) ||
    /ETIMEDOUT|ECONNRESET|ENOTFOUND|EAI_AGAIN|socket hang up|connection lost/i.test(
      message
    )
  );
}

async function withDbRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDbError(error) || attempt === 5) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function queryRows<T = any>(
  conn: Pool,
  sql: string,
  values: unknown[] = []
): Promise<T[]> {
  return withDbRetry(async () => {
    const [rows] = (await conn.query(sql, values)) as [
      RowDataPacket[],
      unknown,
    ];
    return rows as T[];
  });
}

export async function execSql(
  conn: Pool,
  sql: string,
  values: unknown[] = []
): Promise<ResultSetHeader> {
  return withDbRetry(async () => {
    const [result] = (await conn.query(sql, values)) as [
      ResultSetHeader,
      unknown,
    ];
    return result;
  });
}

export function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

export async function createOwner(conn: Pool) {
  const result = await execSql(
    conn,
    `INSERT INTO users (openId, name, email, loginMethod, role)
     VALUES (?, ?, ?, 'e2e', 'user')`,
    [OWNER_OPEN_ID, OWNER_NAME, OWNER_EMAIL]
  );
  const id = Number(result.insertId);
  if (!id) throw new Error("Failed to create e2e owner.");
  return { id, openId: OWNER_OPEN_ID, name: OWNER_NAME, email: OWNER_EMAIL };
}

export async function createStoreFixture(
  conn: Pool,
  ownerId: number,
  label: string,
  name = `E2E ${label}`
): Promise<E2eStore> {
  const slug = `e2e-${label}-${RUN_SHORT}`;
  const result = await execSql(
    conn,
    `INSERT INTO stores (ownerId, name, slug, language, isActive)
     VALUES (?, ?, ?, 'dz-ar', 1)`,
    [ownerId, name, slug]
  );
  const id = Number(result.insertId);
  if (!id) throw new Error(`Failed to create store fixture ${slug}.`);
  const snapshot = JSON.stringify(DEFAULT_MODERN_CONFIG);
  await execSql(
    conn,
    `INSERT INTO storefront_versions
       (ownerId, storeId, versionNumber, snapshotJson, sourceDraftVersion, note, publishedBy)
     VALUES (?, ?, 1, ?, 1, 'e2e bootstrap:modern', ?)`,
    [ownerId, id, snapshot, ownerId]
  );
  await execSql(
    conn,
    `INSERT INTO storefront_drafts
       (ownerId, storeId, configJson, concurrencyVersion, updatedBy)
     VALUES (?, ?, ?, 1, ?)`,
    [ownerId, id, snapshot, ownerId]
  );
  return { id, ownerId, name, slug };
}

export async function setLatestPublishedThemeColors(
  conn: Pool,
  storeId: number,
  colors: Record<string, string>
) {
  const versions = await queryRows<{ id: number; snapshotJson: string }>(
    conn,
    "SELECT id, snapshotJson FROM storefront_versions WHERE storeId = ? ORDER BY versionNumber DESC, id DESC LIMIT 1",
    [storeId]
  );
  if (!versions.length) {
    throw new Error(`Store ${storeId} has no published version.`);
  }
  const snapshot = JSON.parse(versions[0].snapshotJson);
  snapshot.theme = {
    ...(snapshot.theme ?? {}),
    colors: {
      ...((snapshot.theme ?? {}).colors ?? {}),
      ...colors,
    },
  };
  const json = JSON.stringify(snapshot);
  await execSql(
    conn,
    "UPDATE storefront_versions SET snapshotJson = ? WHERE id = ?",
    [json, versions[0].id]
  );
  await execSql(
    conn,
    "UPDATE storefront_drafts SET configJson = ? WHERE storeId = ?",
    [json, storeId]
  );
}

export async function createProductFixture(
  conn: Pool,
  store: E2eStore,
  input: {
    title: string;
    price?: string;
    inventory?: number;
    imageUrl?: string;
    imageStorageKey?: string;
    categoryId?: number;
    status?: "active" | "draft";
  }
) {
  const result = await execSql(
    conn,
    `INSERT INTO store_products
       (ownerId, storeId, title, description, productKind, currency, status,
        price, inventory, trackInventory, continueSelling, deliveryPricingMode, categoryId)
     VALUES (?, ?, ?, '', 'physical', 'DZD', ?, ?, ?, 1, 0, 'manual', ?)`,
    [
      store.ownerId,
      store.id,
      input.title,
      input.status ?? "active",
      input.price ?? "2500.00",
      input.inventory ?? 20,
      input.categoryId ?? null,
    ]
  );
  const id = Number(result.insertId);
  if (!id) throw new Error("Failed to create product fixture.");
  if (input.imageUrl) {
    await execSql(
      conn,
      `INSERT INTO store_product_images (productId, storageKey, url, altText, position)
       VALUES (?, ?, ?, ?, 0)`,
      [id, input.imageStorageKey ?? input.imageUrl.replace(/^\/manus-storage\//, ""), input.imageUrl, input.title]
    );
  }
  return id;
}

export async function createCategoryFixture(
  conn: Pool,
  store: E2eStore,
  input: { name: string; slug: string; imageUrl?: string }
) {
  const result = await execSql(
    conn,
    `INSERT INTO categories (ownerId, storeId, name, slug, imageUrl, sortOrder, isActive)
     VALUES (?, ?, ?, ?, ?, 0, 1)`,
    [store.ownerId, store.id, input.name, input.slug, input.imageUrl ?? null]
  );
  return Number(result.insertId);
}

export async function attachProductToCategory(
  conn: Pool,
  store: E2eStore,
  productId: number,
  categoryId: number
) {
  await execSql(
    conn,
    `UPDATE store_products SET categoryId = ? WHERE id = ? AND storeId = ?`,
    [categoryId, productId, store.id]
  );
  await execSql(
    conn,
    `INSERT IGNORE INTO product_categories (storeId, productId, categoryId)
     VALUES (?, ?, ?)`,
    [store.id, productId, categoryId]
  );
}

export async function createOfferFixture(
  conn: Pool,
  store: E2eStore,
  input: {
    name: string;
    slug: string;
    imageUrl?: string;
    productId: number;
    discountPercent?: string;
  }
) {
  const result = await execSql(
    conn,
    `INSERT INTO offers
       (ownerId, storeId, kind, name, slug, imageUrl, discountType, discountValue,
        freeDelivery, isActive, sortOrder)
     VALUES (?, ?, 'bundle', ?, ?, ?, 'percent', ?, 0, 1, 0)`,
    [
      store.ownerId,
      store.id,
      input.name,
      input.slug,
      input.imageUrl ?? null,
      input.discountPercent ?? "10.00",
    ]
  );
  const offerId = Number(result.insertId);
  await execSql(
    conn,
    `INSERT INTO offer_products (storeId, offerId, productId, quantity)
     VALUES (?, ?, ?, 1)`,
    [store.id, offerId, input.productId]
  );
  return offerId;
}

export async function createOrderFixture(
  conn: Pool,
  store: E2eStore,
  input: {
    orderNumber: string;
    productId: number;
    productTitle: string;
    price?: string;
    quantity?: number;
    customerName?: string;
    customerPhone?: string;
  }
) {
  const price = input.price ?? "2500.00";
  const quantity = input.quantity ?? 1;
  const total = (Number(price) * quantity).toFixed(2);
  const result = await execSql(
    conn,
    `INSERT INTO store_orders
       (ownerId, storeId, orderNumber, customerName, customerPhone, wilaya,
        wilayaCode, deliveryMethod, address, paymentMethod, paymentStatus,
        fulfillmentStatus, subtotal, total)
     VALUES (?, ?, ?, ?, ?, 'الجزائر', '16', 'home', 'E2E address', 'cod', 'pending',
        'new', ?, ?)`,
    [
      store.ownerId,
      store.id,
      input.orderNumber,
      input.customerName ?? "E2E Customer",
      input.customerPhone ?? "0551234567",
      price,
      total,
    ]
  );
  const orderId = Number(result.insertId);
  await execSql(
    conn,
    `INSERT INTO store_order_items
       (orderId, productId, title, unitPrice, quantity, lineTotal)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [orderId, input.productId, input.productTitle, price, quantity, total]
  );
  return orderId;
}

export function createAgentPasswordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export async function createAgentFixture(
  conn: Pool,
  store: E2eStore,
  input: { name: string; email: string; password: string }
) {
  const result = await execSql(
    conn,
    `INSERT INTO call_center_agents
       (ownerId, storeId, name, email, passwordHash, enabled)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [
      store.ownerId,
      store.id,
      input.name,
      input.email,
      createAgentPasswordHash(input.password),
    ]
  );
  return Number(result.insertId);
}

export async function checksumStore1(conn: Pool) {
  const storeRows = await queryRows(
    conn,
    "SELECT id, ownerId, name, slug, language, templateId, aiStyleConfig, storePublicSettings, isActive FROM stores WHERE id = 30001 OR slug = 'store-1' ORDER BY id"
  );
  const ids = storeRows.map(row => Number(row.id));
  if (!ids.length) {
    return {
      hash: sha256("[]"),
      storeIds: ids,
      versionCount: 0,
      draftCount: 0,
      productCount: 0,
      orderCount: 0,
    };
  }
  const versions = await queryRows(
    conn,
    "SELECT id, storeId, versionNumber, snapshotJson, sourceDraftVersion, note, publishedBy FROM storefront_versions WHERE storeId IN (?) ORDER BY storeId, versionNumber, id",
    [ids]
  );
  const drafts = await queryRows(
    conn,
    "SELECT id, storeId, concurrencyVersion, configJson, updatedBy FROM storefront_drafts WHERE storeId IN (?) ORDER BY storeId, id",
    [ids]
  );
  const products = await queryRows(
    conn,
    "SELECT id, storeId, title, status, price, inventory FROM store_products WHERE storeId IN (?) ORDER BY id",
    [ids]
  );
  const orders = await queryRows(
    conn,
    "SELECT id, storeId, orderNumber, fulfillmentStatus, total FROM store_orders WHERE storeId IN (?) ORDER BY id",
    [ids]
  );
  return {
    hash: sha256(
      JSON.stringify({ storeRows, versions, drafts, products, orders })
    ),
    storeIds: ids,
    versionCount: versions.length,
    draftCount: drafts.length,
    productCount: products.length,
    orderCount: orders.length,
  };
}

export async function listStoreScopedTables(conn: Pool) {
  const rows = await queryRows<{ TABLE_NAME: string }>(
    conn,
    `SELECT TABLE_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME = 'storeId'
     ORDER BY TABLE_NAME`
  );
  return rows.map(row => row.TABLE_NAME);
}

export async function cleanupE2eData(
  conn: Pool,
  ownerId: number,
  storeIds: number[],
  extraStorageDirs: string[] = []
) {
  const cleaned: Record<string, number> = {};
  const storeScopedTables = await listStoreScopedTables(conn);
  let productIds: number[] = [];
  let orderIds: number[] = [];
  let agentIds: number[] = [];

  if (storeIds.length) {
    productIds = (
      await queryRows<{ id: number }>(
        conn,
        "SELECT id FROM store_products WHERE storeId IN (?)",
        [storeIds]
      )
    ).map(row => Number(row.id));
    orderIds = (
      await queryRows<{ id: number }>(
        conn,
        "SELECT id FROM store_orders WHERE storeId IN (?)",
        [storeIds]
      )
    ).map(row => Number(row.id));
    agentIds = (
      await queryRows<{ id: number }>(
        conn,
        "SELECT id FROM call_center_agents WHERE storeId IN (?)",
        [storeIds]
      )
    ).map(row => Number(row.id));
  }

  for (const table of storeScopedTables) {
    if (table === "stores") continue;
    if (!storeIds.length) {
      cleaned[table] = 0;
      continue;
    }
    const result = await execSql(
      conn,
      `DELETE FROM \`${table}\` WHERE storeId IN (?)`,
      [storeIds]
    );
    cleaned[table] = result.affectedRows ?? 0;
  }

  cleaned.store_product_images = productIds.length
    ? (
        await execSql(conn, "DELETE FROM store_product_images WHERE productId IN (?)", [
          productIds,
        ])
      ).affectedRows ?? 0
    : 0;
  cleaned.store_product_variants = productIds.length
    ? (
        await execSql(conn, "DELETE FROM store_product_variants WHERE productId IN (?)", [
          productIds,
        ])
      ).affectedRows ?? 0
    : 0;
  cleaned.store_product_offers = productIds.length
    ? (
        await execSql(conn, "DELETE FROM store_product_offers WHERE productId IN (?)", [
          productIds,
        ])
      ).affectedRows ?? 0
    : 0;
  cleaned.store_order_items = orderIds.length
    ? (
        await execSql(conn, "DELETE FROM store_order_items WHERE orderId IN (?)", [
          orderIds,
        ])
      ).affectedRows ?? 0
    : 0;
  cleaned.call_center_sessions = agentIds.length
    ? (
        await execSql(conn, "DELETE FROM call_center_sessions WHERE agentId IN (?)", [
          agentIds,
        ])
      ).affectedRows ?? 0
    : 0;
  cleaned.call_center_agent_products =
    agentIds.length || productIds.length
      ? (
          await execSql(
            conn,
            "DELETE FROM call_center_agent_products WHERE agentId IN (?) OR productId IN (?)",
            [
              agentIds.length ? agentIds : [-1],
              productIds.length ? productIds : [-1],
            ]
          )
        ).affectedRows ?? 0
      : 0;

  if (storeIds.length) {
    cleaned.stores =
      (
        await execSql(
          conn,
          "DELETE FROM stores WHERE id IN (?) AND ownerId = ?",
          [storeIds, ownerId]
        )
      ).affectedRows ?? 0;
  }

  cleaned.users =
    (
      await execSql(
        conn,
        "DELETE FROM users WHERE id = ? AND openId LIKE 'e2e-%'",
        [ownerId]
      )
    ).affectedRows ?? 0;

  for (const storeId of storeIds) {
    fs.rmSync(path.join(ROOT, "file_storage", "storefront", String(storeId)), {
      recursive: true,
      force: true,
    });
  }
  fs.rmSync(path.join(ROOT, "file_storage", "products", String(ownerId)), {
    recursive: true,
    force: true,
  });
  fs.rmSync(
    path.join(ROOT, "file_storage", "digital-products", String(ownerId)),
    { recursive: true, force: true }
  );
  for (const dir of extraStorageDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { cleaned, productIds, orderIds, agentIds };
}

export async function verifyCleanup(
  conn: Pool,
  ownerId: number,
  storeIds: number[],
  extraStorageDirs: string[] = []
) {
  const leftovers: Record<string, number> = {};
  const storeScopedTables = await listStoreScopedTables(conn);
  for (const table of storeScopedTables) {
    if (!storeIds.length) continue;
    const rows = await queryRows<{ c: number }>(
      conn,
      `SELECT COUNT(*) AS c FROM \`${table}\` WHERE storeId IN (?)`,
      [storeIds]
    );
    if (Number(rows[0]?.c ?? 0) > 0)
      leftovers[table] = Number(rows[0]?.c ?? 0);
  }
  const remainingStores = await queryRows<{ c: number }>(
    conn,
    "SELECT COUNT(*) AS c FROM stores WHERE ownerId = ?",
    [ownerId]
  );
  if (Number(remainingStores[0]?.c ?? 0) > 0)
    leftovers.remaining_stores = Number(remainingStores[0]?.c ?? 0);
  const remainingUsers = await queryRows<{ c: number }>(
    conn,
    "SELECT COUNT(*) AS c FROM users WHERE id = ? OR openId = ?",
    [ownerId, OWNER_OPEN_ID]
  );
  if (Number(remainingUsers[0]?.c ?? 0) > 0)
    leftovers.remaining_users = Number(remainingUsers[0]?.c ?? 0);

  for (const storeId of storeIds) {
    const dir = path.join(ROOT, "file_storage", "storefront", String(storeId));
    if (fs.existsSync(dir)) leftovers[`file_storage/storefront/${storeId}`] = 1;
  }
  const productDir = path.join(ROOT, "file_storage", "products", String(ownerId));
  if (fs.existsSync(productDir)) leftovers[`file_storage/products/${ownerId}`] = 1;
  const digitalDir = path.join(
    ROOT,
    "file_storage",
    "digital-products",
    String(ownerId)
  );
  if (fs.existsSync(digitalDir))
    leftovers[`file_storage/digital-products/${ownerId}`] = 1;
  for (const dir of extraStorageDirs) {
    if (fs.existsSync(dir)) leftovers[dir] = 1;
  }
  return leftovers;
}

export type StaleE2eSweepSummary = {
  sweptOwners: number;
  sweptStores: Array<{ id: number; slug: string; ownerId: number }>;
  skippedOwners: Array<{ id: number; openId: string; reason: string }>;
  cleaned: Record<string, number>;
  probeDirsRemoved: number;
};

/**
 * Sweep e2e leftovers from previous interrupted runs before the current run
 * starts. Only touches users with openId LIKE 'e2e-%', stores owned by them
 * whose slug starts with 'e2e-', their store-scoped rows, and their files.
 * Never touches store-1, non-e2e stores, or an owner with a non-e2e store.
 */
export async function sweepStaleE2eData(
  conn: Pool,
  keepOpenId: string = OWNER_OPEN_ID
): Promise<StaleE2eSweepSummary> {
  const staleUsers = await queryRows<{ id: number; openId: string }>(
    conn,
    "SELECT id, openId FROM users WHERE openId LIKE 'e2e-%' AND openId <> ? ORDER BY id",
    [keepOpenId]
  );
  const cleaned: Record<string, number> = {};
  const sweptStores: StaleE2eSweepSummary["sweptStores"] = [];
  const skippedOwners: StaleE2eSweepSummary["skippedOwners"] = [];
  let sweptOwners = 0;

  const storageRoot = path.join(ROOT, "file_storage");
  const probeDirs: string[] = [];
  if (fs.existsSync(storageRoot)) {
    for (const entry of fs.readdirSync(storageRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith("e2e-probe-")) {
        probeDirs.push(path.join(storageRoot, entry.name));
      }
    }
  }

  for (const user of staleUsers) {
    const owned = await queryRows<{ id: number; slug: string }>(
      conn,
      "SELECT id, slug FROM stores WHERE ownerId = ? ORDER BY id",
      [user.id]
    );
    const protectedHit = owned.find(
      row => Number(row.id) === 30001 || row.slug === "store-1"
    );
    if (protectedHit) {
      throw new Error(
        `Refusing stale e2e sweep: e2e user ${user.id} owns protected store ${JSON.stringify(protectedHit)}.`
      );
    }
    const nonE2e = owned.filter(row => !String(row.slug).startsWith("e2e-"));
    if (nonE2e.length) {
      skippedOwners.push({
        id: user.id,
        openId: user.openId,
        reason: `owns non-e2e store(s): ${nonE2e.map(row => row.slug).join(",")}`,
      });
      continue;
    }
    const storeIds = owned.map(row => Number(row.id));
    const result = await cleanupE2eData(conn, user.id, storeIds);
    for (const [table, count] of Object.entries(result.cleaned)) {
      cleaned[table] = (cleaned[table] ?? 0) + count;
    }
    sweptOwners += 1;
    for (const row of owned) {
      sweptStores.push({
        id: Number(row.id),
        slug: row.slug,
        ownerId: user.id,
      });
    }
  }

  let probeDirsRemoved = 0;
  for (const dir of probeDirs) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
      probeDirsRemoved += 1;
    }
  }

  return {
    sweptOwners,
    sweptStores,
    skippedOwners,
    cleaned,
    probeDirsRemoved,
  };
}

export async function countStaleE2eLeftovers(conn: Pool) {
  const storeRows = await queryRows<{ c: number }>(
    conn,
    `SELECT COUNT(*) AS c
     FROM stores s
     JOIN users u ON u.id = s.ownerId
     WHERE u.openId LIKE 'e2e-%' AND s.slug LIKE 'e2e-%'`
  );
  const userRows = await queryRows<{ c: number }>(
    conn,
    "SELECT COUNT(*) AS c FROM users WHERE openId LIKE 'e2e-%'"
  );
  return {
    stores: Number(storeRows[0]?.c ?? 0),
    users: Number(userRows[0]?.c ?? 0),
  };
}
