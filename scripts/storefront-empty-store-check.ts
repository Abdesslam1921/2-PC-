/**
 * LIVE check: a brand-new store (created through the single DB-layer creation
 * helper) has a published Modern v1 storefront and NO products.
 *
 * Verifies home / missing product / cart HTML / sitemap / SEO / theme head
 * injection answer without errors, then cleans up every probe row.
 *
 *   pnpm exec tsx scripts/storefront-empty-store-check.ts
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createConnection, type Connection } from "mysql2/promise";
import express from "express";
import { applySeoToHtml, registerSeoRoutes } from "../server/seoRoutes";
import { applyStorefrontThemeToHtml } from "../server/storefrontThemeHtml";
import { publicOriginForStore } from "../server/publicOrigin";
import { createStoreWithDefaultStorefront } from "../server/storeCreation";
import { ensureDefaultStorefront } from "../server/storefrontDb";
import { resolvePublicConfigForStore } from "../server/storefrontPublic";
import { invalidatePublicConfig } from "../server/storefrontPublicConfigCache";
import {
  getPublicStoreProduct,
  listPublicCategories,
  listPublicStoreProducts,
} from "../server/db";

const ROOT = process.cwd();
const env = fs.readFileSync(path.join(ROOT, ".env"), "utf8");
const url = env
  .match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/m)![1]
  .trim()
  .replace(/^['"]|['"]$/g, "");
process.env.DATABASE_URL = process.env.DATABASE_URL || url;
process.env.APP_BASE_DOMAIN =
  process.env.APP_BASE_DOMAIN || "abdou-store.com";

const PREFIX = "probeempty-";
const RUN_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const STORE_SLUG = `${PREFIX}store-${RUN_ID}`;
const STORE_HOST = `${STORE_SLUG}.abdou-store.com`;
const OWNER_OPEN_ID = `${PREFIX}owner-${RUN_ID}`;
const OWNER_EMAIL = `${OWNER_OPEN_ID}@probe.invalid`;

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: boolean, detail = "") =>
  results.push({ name, ok, detail });

const conn: Connection = await createConnection(url);
const q = async (sql: string, values: unknown[] = []) => {
  const [rows] = (await conn.query(sql, values)) as [any, unknown];
  return rows;
};

let ownerId: number | undefined;
let storeId: number | undefined;
let server: http.Server | undefined;

const request = (port: number, requestPath: string) =>
  new Promise<{ status: number; body: string; contentType: string }>(
    (resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port,
          path: requestPath,
          method: "GET",
          headers: { Host: STORE_HOST },
        },
        res => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", chunk => (body += chunk));
          res.on("end", () =>
            resolve({
              status: res.statusCode ?? 0,
              body,
              contentType: String(res.headers["content-type"] ?? ""),
            })
          );
        }
      );
      req.on("error", reject);
      req.end();
    }
  );

try {
  const ownerRes = await q(
    `INSERT INTO users (openId, name, email, loginMethod, role)
     VALUES (?, 'Empty Store Probe Owner', ?, 'probe', 'user')`,
    [OWNER_OPEN_ID, OWNER_EMAIL]
  );
  ownerId = Number(ownerRes.insertId);
  const store = await createStoreWithDefaultStorefront({
    ownerId,
    name: "متجر جديد فارغ",
    slug: STORE_SLUG,
    language: "dz-ar",
    isActive: true,
  });
  storeId = store.id;

  const versions = await q(
    "SELECT versionNumber, snapshotJson, note FROM storefront_versions WHERE storeId = ?",
    [storeId]
  );
  const drafts = await q(
    "SELECT concurrencyVersion, configJson FROM storefront_drafts WHERE storeId = ?",
    [storeId]
  );
  const audits = await q(
    "SELECT action, metadataJson FROM storefront_audit_logs WHERE storeId = ?",
    [storeId]
  );
  check(
    "new store is seeded with published Modern v1 + draft v1",
    versions.length === 1 &&
      Number(versions[0].versionNumber) === 1 &&
      JSON.parse(versions[0].snapshotJson).templateKey === "modern" &&
      String(versions[0].note).startsWith("bootstrap:modern") &&
      drafts.length === 1 &&
      Number(drafts[0].concurrencyVersion) === 1
  );
  check(
    "bootstrap audit uses existing action 'publish' + metadata marker",
    audits.length === 1 &&
      audits[0].action === "publish" &&
      JSON.parse(audits[0].metadataJson).source === "store_creation"
  );

  const config = await resolvePublicConfigForStore({ id: storeId, name: store.name });
  check(
    "publicConfig resolves published Modern (not legacy null)",
    Boolean(config) &&
      config!.templateKey === "modern" &&
      config!.versionNumber === 1 &&
      config!.fallback === false
  );

  const products = await listPublicStoreProducts(storeId);
  const categories = await listPublicCategories(storeId);
  const missingProduct = await getPublicStoreProduct(999999999, storeId);
  check(
    "empty catalog queries are safe (0 products, 0 categories, missing -> undefined)",
    products.length === 0 && categories.length === 0 && missingProduct === undefined
  );

  const indexHtml = fs.readFileSync(
    path.join(ROOT, "client", "index.html"),
    "utf8"
  );
  const app = express();
  app.use((_req, res, next) => {
    res.locals.store = store;
    next();
  });
  registerSeoRoutes(app);
  app.use("*", async (req, res, next) => {
    try {
      const seo = await applySeoToHtml(req, indexHtml, res.locals.store);
      const page = await applyStorefrontThemeToHtml(
        req,
        seo,
        res.locals.store
      );
      res.status(200).type("html").send(page);
    } catch (error) {
      next(error);
    }
  });

  server = http.createServer(app);
  await new Promise<void>(resolve => server!.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const origin = publicOriginForStore({ slug: STORE_SLUG }) ?? "";

  const home = await request(port, "/");
  check(
    "home HTML 200 with SEO + injected Modern theme tokens",
    home.status === 200 &&
      home.body.includes("<title>متجر جديد فارغ</title>") &&
      home.body.includes(`<link rel="canonical" href="${origin}/">`) &&
      home.body.includes('property="og:title"') &&
      home.body.includes('id="sf-theme-tokens"') &&
      home.body.includes("--sf-color-primary:#0F766E")
  );

  const missing = await request(port, "/p/999999999");
  check(
    "missing product page: 404 + noindex, no Product JSON-LD",
    missing.status === 404 &&
      missing.body.includes('content="noindex, nofollow"') &&
      !missing.body.includes('"@type":"Product"') &&
      missing.body.includes('id="sf-theme-tokens"')
  );

  const cart = await request(port, "/store/cart");
  check(
    "cart HTML 200 with theme injection, no server error",
    cart.status === 200 &&
      cart.contentType.includes("text/html") &&
      cart.body.includes('id="sf-theme-tokens"') &&
      cart.body.includes("<title>")
  );

  const sitemap = await request(port, "/sitemap.xml");
  const urlCount = (sitemap.body.match(/<url>/g) ?? []).length;
  check(
    "sitemap 200 lists only the home URL (no products)",
    sitemap.status === 200 &&
      sitemap.contentType.includes("xml") &&
      sitemap.body.includes("<urlset") &&
      sitemap.body.includes(`${origin}/</loc>`) &&
      !sitemap.body.includes("/p/") &&
      urlCount === 1,
    `urls=${urlCount}`
  );

  const robots = await request(port, "/robots.txt");
  check(
    "robots.txt advertises the store sitemap",
    robots.status === 200 &&
      robots.body.includes(`Sitemap: ${origin}/sitemap.xml`)
  );

  // Self-heal check: simulate an anomalous store WITHOUT any version but with
  // an existing draft; ensureDefaultStorefront must restore v1 and keep draft.
  await q("DELETE FROM storefront_versions WHERE storeId = ?", [storeId]);
  await q("DELETE FROM storefront_audit_logs WHERE storeId = ?", [storeId]);
  const keepMarker = JSON.stringify({
    ...JSON.parse(
      String(
        (
          await q("SELECT configJson FROM storefront_drafts WHERE storeId = ?", [
            storeId,
          ])
        )[0].configJson
      )
    ),
    selfHealMarker: "KEEP-DRAFT",
  });
  await q("UPDATE storefront_drafts SET configJson = ? WHERE storeId = ?", [
    keepMarker,
    storeId,
  ]);
  const healed = await ensureDefaultStorefront(storeId, {
    source: "self_heal",
  });
  const healedVersions = await q(
    "SELECT versionNumber FROM storefront_versions WHERE storeId = ?",
    [storeId]
  );
  const healedDrafts = await q(
    "SELECT concurrencyVersion, configJson FROM storefront_drafts WHERE storeId = ?",
    [storeId]
  );
  check(
    "self-heal restores modern v1 without overwriting the existing draft",
    healed.created === true &&
      healed.versionNumber === 1 &&
      healed.draftCreated === false &&
      healedVersions.length === 1 &&
      healedDrafts.length === 1 &&
      String(healedDrafts[0].configJson).includes("KEEP-DRAFT")
  );

  // Public GET on a truly anomalous store (no version, no draft): read-only
  // Modern fallback + no DB writes (self-heal must NOT run from public read).
  await q("DELETE FROM storefront_versions WHERE storeId = ?", [storeId]);
  await q("DELETE FROM storefront_drafts WHERE storeId = ?", [storeId]);
  await q("DELETE FROM storefront_audit_logs WHERE storeId = ?", [storeId]);
  invalidatePublicConfig(storeId);
  const publicFallback = await resolvePublicConfigForStore({
    id: storeId,
    name: store.name,
  });
  const afterPublicRead = await q(
    `SELECT
       (SELECT COUNT(*) FROM storefront_versions WHERE storeId = ?) versions,
       (SELECT COUNT(*) FROM storefront_drafts WHERE storeId = ?) drafts,
       (SELECT COUNT(*) FROM storefront_audit_logs WHERE storeId = ?) audits`,
    [storeId, storeId, storeId]
  );
  check(
    "public read serves read-only Modern fallback + writes nothing (no self-heal on public GET)",
    publicFallback?.templateKey === "modern" &&
      publicFallback.fallback === true &&
      publicFallback.fallbackReason === "no_published_version" &&
      publicFallback.versionNumber === null &&
      Number(afterPublicRead[0].versions) === 0 &&
      Number(afterPublicRead[0].drafts) === 0 &&
      Number(afterPublicRead[0].audits) === 0,
    JSON.stringify(afterPublicRead[0])
  );
} catch (error) {
  check(
    "empty store live probe completed",
    false,
    error instanceof Error ? error.message : String(error)
  );
} finally {
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  if (ownerId && storeId) {
    const guardRows = await q(
      "SELECT id, ownerId, slug FROM stores WHERE id = ? AND ownerId = ? AND slug = ?",
      [storeId, ownerId, STORE_SLUG]
    );
    if (guardRows.length === 1) {
      await q("DELETE FROM storefront_audit_logs WHERE storeId = ?", [storeId]);
      await q("DELETE FROM storefront_versions WHERE storeId = ?", [storeId]);
      await q("DELETE FROM storefront_drafts WHERE storeId = ?", [storeId]);
      await q("DELETE FROM store_products WHERE storeId = ?", [storeId]);
      await q("DELETE FROM stores WHERE id = ? AND ownerId = ? AND slug = ?", [
        storeId,
        ownerId,
        STORE_SLUG,
      ]);
      await q("DELETE FROM users WHERE id = ? AND openId = ?", [
        ownerId,
        OWNER_OPEN_ID,
      ]);
      const left = await q(
        `SELECT
           (SELECT COUNT(*) FROM stores WHERE id = ?) stores,
           (SELECT COUNT(*) FROM users WHERE id = ?) users,
           (SELECT COUNT(*) FROM storefront_versions WHERE storeId = ?) versions,
           (SELECT COUNT(*) FROM storefront_drafts WHERE storeId = ?) drafts,
           (SELECT COUNT(*) FROM storefront_audit_logs WHERE storeId = ?) audits`,
        [storeId, ownerId, storeId, storeId, storeId]
      );
      check(
        "zero probe rows remain",
        Object.values(left[0] as Record<string, number>).every(
          value => Number(value) === 0
        ),
        JSON.stringify(left[0])
      );
    } else {
      check("cleanup skipped: guard failed", false);
    }
  }
  await conn.end();
}

let passed = 0;
for (const result of results) {
  if (result.ok) passed += 1;
  console.log(
    `${result.ok ? "PASS" : "FAIL"}: ${result.name}${result.detail ? ` (${result.detail})` : ""}`
  );
}
console.log(`${passed}/${results.length} PASS`);
process.exit(passed === results.length ? 0 : 1);
