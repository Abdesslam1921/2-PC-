/**
 * LIVE check for scripts/create-owner.ts against a temporary EMPTY database.
 *
 * Never touches the application database: it creates a uniquely named
 * temporary schema, runs the dry-run and --apply flows, verifies the created
 * owner/store/storefront rows and that the password never appears in output,
 * then drops the temporary schema.
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";

const ROOT = process.cwd();
const baseUrl = (process.env.DATABASE_URL ?? "").trim();
if (!baseUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}
const dbName = `abdou_store_owner_check_${Date.now()}`;
if (!/^[a-z0-9_]+$/.test(dbName)) throw new Error("bad temp db name");
const tempUrl = new URL(baseUrl);
tempUrl.pathname = `/${dbName}`;

const tsxCli = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const scriptPath = path.join(ROOT, "scripts", "create-owner.ts");

function runScript(
  args: string[],
  options: { databaseUrl: string; password?: string }
) {
  return spawnSync(process.execPath, [tsxCli, scriptPath, ...args], {
    cwd: ROOT,
    env: {
      ...process.env,
      DATABASE_URL: options.databaseUrl,
      ...(options.password !== undefined
        ? { OWNER_PASSWORD: options.password }
        : {}),
    },
    encoding: "utf8",
    timeout: 120_000,
  });
}

const results: Array<{ name: string; ok: boolean; detail: string }> = [];
const check = (name: string, ok: boolean, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};

const admin = await mysql.createConnection(baseUrl);
let conn: mysql.Connection | undefined;
try {
  const baseDbName = decodeURIComponent(
    new URL(baseUrl).pathname.replace(/^\//, "")
  );
  await admin.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4`);
  const [tableRows] = await admin.query<any[]>(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ? ORDER BY table_name",
    [baseDbName]
  );
  if (!tableRows.length) throw new Error("source schema has no tables");
  conn = await mysql.createConnection(tempUrl.toString());
  await conn.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const row of tableRows) {
    const [createRows] = await admin.query<any[]>(
      `SHOW CREATE TABLE \`${baseDbName}\`.\`${row.name}\``
    );
    const statement = createRows[0]?.["Create Table"];
    if (typeof statement !== "string") {
      throw new Error(`missing DDL for ${row.name}`);
    }
    await conn.query(statement);
  }
  await conn.query("SET FOREIGN_KEY_CHECKS = 1");

  const emptyCounts = async () => {
    const [users] = await conn!.query<any[]>("SELECT COUNT(*) AS c FROM users");
    const [stores] = await conn!.query<any[]>("SELECT COUNT(*) AS c FROM stores");
    return { users: Number(users[0].c), stores: Number(stores[0].c) };
  };

  const password = "Temp-Owner-Password-9f3d";
  const dry = runScript(
    [
      "--email",
      "check-owner@example.com",
      "--name",
      "Check Owner",
      "--store-name",
      "Check Store",
      "--slug",
      "check-store",
    ],
    { databaseUrl: tempUrl.toString(), password }
  );
  const dryOut = `${dry.stdout ?? ""}${dry.stderr ?? ""}`;
  check("dry-run exits 0", dry.status === 0, `status=${dry.status}`);
  check(
    "dry-run reports plan and writes nothing",
    dryOut.includes("dry-run") &&
      dryOut.includes("check-owner@example.com") &&
      dryOut.includes("check-store") &&
      (await emptyCounts()).users === 0 &&
      (await emptyCounts()).stores === 0
  );
  check("dry-run never prints the password", !dryOut.includes(password));

  const missingPassword = runScript(
    ["--email", "check-owner@example.com", "--apply"],
    { databaseUrl: tempUrl.toString() }
  );
  check(
    "apply without password is rejected before any write",
    missingPassword.status === 2 &&
      (await emptyCounts()).users === 0 &&
      (await emptyCounts()).stores === 0,
    `status=${missingPassword.status}`
  );

  const applied = runScript(
    [
      "--email",
      "check-owner@example.com",
      "--name",
      "Check Owner",
      "--store-name",
      "Check Store",
      "--slug",
      "check-store",
      "--apply",
    ],
    { databaseUrl: tempUrl.toString(), password }
  );
  const applyOut = `${applied.stdout ?? ""}${applied.stderr ?? ""}`;
  check("apply exits 0", applied.status === 0, `status=${applied.status}`);
  check(
    "apply output never contains the password or bcrypt hash",
    !applyOut.includes(password) && !applyOut.includes("$2b$")
  );
  check(
    "apply output reports created owner and store ids",
    /id=\d+/.test(applyOut) && applyOut.includes("slug=check-store")
  );

  const [users] = await conn.query<any[]>(
    "SELECT id, openId, name, email, loginMethod, passwordHash, role FROM users"
  );
  const [stores] = await conn.query<any[]>(
    "SELECT id, ownerId, name, slug, isActive FROM stores"
  );
  const [versions] = await conn.query<any[]>(
    "SELECT versionNumber, snapshotJson FROM storefront_versions"
  );
  const [drafts] = await conn.query<any[]>(
    "SELECT concurrencyVersion FROM storefront_drafts"
  );
  check(
    "exactly one owner created with hashed password",
    users.length === 1 &&
      users[0].email === "check-owner@example.com" &&
      users[0].loginMethod === "password" &&
      users[0].role === "super_admin" &&
      typeof users[0].passwordHash === "string" &&
      users[0].passwordHash !== password &&
      (await bcrypt.compare(password, users[0].passwordHash)) === true
  );
  check(
    "exactly one store created for the owner with slug check-store",
    stores.length === 1 &&
      Number(stores[0].ownerId) === Number(users[0].id) &&
      stores[0].slug === "check-store" &&
      stores[0].name === "Check Store" &&
      Boolean(stores[0].isActive)
  );
  check(
    "store has published Modern v1 and draft v1",
    versions.length === 1 &&
      Number(versions[0].versionNumber) === 1 &&
      JSON.parse(versions[0].snapshotJson).templateKey === "modern" &&
      drafts.length === 1 &&
      Number(drafts[0].concurrencyVersion) === 1
  );

  const second = runScript(
    ["--email", "another@example.com", "--apply"],
    { databaseUrl: tempUrl.toString(), password: "Another-Password-123" }
  );
  const secondOut = `${second.stdout ?? ""}${second.stderr ?? ""}`;
  const after = await emptyCounts();
  check(
    "second run on a non-empty database is refused without writes",
    second.status === 1 &&
      secondOut.includes("ليست فارغة") &&
      after.users === 1 &&
      after.stores === 1
  );

  const failed = results.filter(item => !item.ok);
  console.log(
    `\nSummary: ${results.length - failed.length}/${results.length} PASS`
  );
  if (failed.length) process.exitCode = 1;
} finally {
  if (conn) await conn.end().catch(() => {});
  await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``).catch(() => {});
  await admin.end().catch(() => {});
}
