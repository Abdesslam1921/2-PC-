/**
 * Live verification of Phase 7.1 secret-key separation on the dev database.
 *
 * Inserts tagged probe rows encrypted with the legacy v1 key (JWT_SECRET) into
 * every table that stores encrypted merchant secrets, verifies they decrypt,
 * runs the re-encryption CLI (dry-run â†’ apply â†’ apply idempotence), verifies
 * the probes are now v2 and still decrypt, then removes every probe row and
 * confirms zero leftovers. No secret/key/plaintext/ciphertext is printed.
 *
 * Usage:  pnpm exec tsx scripts/secrets-rotation-check.ts
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { createConnection } from "mysql2/promise";
import {
  decryptSecret,
  getSecretEnvelopeVersion,
} from "../server/secureSecrets";

const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is not configured");
  process.exit(1);
}
const jwtSecret = process.env.JWT_SECRET ?? "";
if (process.env.SECRETS_ENCRYPTION_KEY === undefined) {
  console.error("SECRETS_ENCRYPTION_KEY is not configured");
  process.exit(1);
}

const results: Array<{ name: string; ok: boolean }> = [];
const check = (name: string, ok: boolean) => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
};

function legacyEncrypt(plaintext: string): string {
  const key = crypto
    .createHash("sha256")
    .update(jwtSecret, "utf8")
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

function runReencrypt(flag: "--dry-run" | "--apply") {
  const res = spawnSync(
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    ["exec", "tsx", "scripts/reencrypt-secrets.ts", flag],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      timeout: 20 * 60 * 1000,
      shell: process.platform === "win32",
    }
  );
  if (res.status !== 0) {
    console.error(`reencrypt ${flag} exited with ${res.status}`);
    const tail = (res.stderr || res.stdout || "").trim().split(/\r?\n/).slice(-3);
    for (const line of tail) console.error(line);
  }
  return { status: res.status, output: `${res.stdout ?? ""}\n${res.stderr ?? ""}` };
}

type Probe = {
  table: string;
  column: string;
  id: number;
  plaintext: string;
};

const conn = await createConnection({ uri: databaseUrl });
const tag = `probe${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
const probes: Probe[] = [];

async function readProbe(probe: Probe): Promise<string> {
  const [rows] = await conn.query(
    `SELECT \`${probe.column}\` AS payload FROM \`${probe.table}\` WHERE id = ?`,
    [probe.id]
  );
  const list = rows as Array<{ payload: string | null }>;
  if (!list.length || !list[0].payload) return "";
  return String(list[0].payload);
}

async function cleanupProbes(): Promise<number> {
  let leftovers = 0;
  for (const probe of probes) {
    await conn.execute(`DELETE FROM \`${probe.table}\` WHERE id = ?`, [
      probe.id,
    ]);
    const [rows] = await conn.query(
      `SELECT COUNT(*) AS n FROM \`${probe.table}\` WHERE id = ?`,
      [probe.id]
    );
    leftovers += Number((rows as Array<{ n: number }>)[0]?.n ?? 0);
  }
  return leftovers;
}

try {
  // Insert one legacy-v1 probe row per encrypted-secret table.
  const legacyValues = (probeIndex: number) => ({
    o: crypto.randomBytes(4).toString("hex"),
    idx: probeIndex,
  });

  // 1) delivery_carrier_connections.apiTokenEncrypted
  {
    const v = legacyValues(1);
    const plaintext = `probe-secret-${tag}-dcc-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO delivery_carrier_connections
         (ownerId, storeId, provider, accountName, status, apiTokenEncrypted)
       VALUES (?, NULL, 'yalidine', ?, 'disconnected', ?)`,
      [990001, `probe-${tag}-${v.o}`, legacyEncrypt(plaintext)]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "delivery_carrier_connections",
      column: "apiTokenEncrypted",
      id,
      plaintext,
    });
  }

  // 2) merchant_carrier_credentials.api_token
  {
    const v = legacyValues(2);
    const plaintext = `probe-secret-${tag}-mcc-${v.o}`;
    const merchantId = 990000 + Math.floor(Math.random() * 1000);
    const carrierId = 990000 + Math.floor(Math.random() * 1000);
    const [res] = await conn.execute(
      `INSERT INTO merchant_carrier_credentials
         (merchant_id, carrier_id, api_base_url, api_token, is_active)
       VALUES (?, ?, ?, ?, 1)`,
      [merchantId, carrierId, "https://example.invalid", legacyEncrypt(plaintext)]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "merchant_carrier_credentials",
      column: "api_token",
      id,
      plaintext,
    });
  }

  // 3) store_connecteurs.secretEncrypted
  {
    const v = legacyValues(3);
    const plaintext = `probe-secret-${tag}-sc-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO store_connecteurs
         (ownerId, storeId, kind, label, secretEncrypted, enabled)
       VALUES (?, NULL, 'meta_capi', ?, ?, 0)`,
      [990001, `probe-${tag}-${v.o}`, legacyEncrypt(plaintext)]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "store_connecteurs",
      column: "secretEncrypted",
      id,
      plaintext,
    });
  }

  // 4) meta_oauth_states.codeVerifierEncrypted
  {
    const v = legacyValues(4);
    const plaintext = `probe-secret-${tag}-mos-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO meta_oauth_states
         (ownerId, storeId, stateHash, codeVerifierEncrypted, redirectUri, expiresAt)
       VALUES (?, NULL, ?, ?, 'https://example.invalid/cb', ?)`,
      [
        990001,
        `probe-${tag}-${v.o}`,
        legacyEncrypt(plaintext),
        new Date(Date.now() + 60 * 60 * 1000),
      ]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "meta_oauth_states",
      column: "codeVerifierEncrypted",
      id,
      plaintext,
    });
  }

  // 5) meta_ad_accounts.accessTokenEncrypted
  {
    const v = legacyValues(5);
    const plaintext = `probe-secret-${tag}-maa-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO meta_ad_accounts
         (ownerId, storeId, externalAccountId, name, accessTokenEncrypted, status)
       VALUES (?, NULL, ?, ?, ?, 'connected')`,
      [
        990001,
        `probe-act-${tag}-${v.o}`,
        `probe-${tag}-${v.o}`,
        legacyEncrypt(plaintext),
      ]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "meta_ad_accounts",
      column: "accessTokenEncrypted",
      id,
      plaintext,
    });
  }

  // 6) tracking_retarget_settings.whatsappTokenEncrypted
  {
    const v = legacyValues(6);
    const plaintext = `probe-secret-${tag}-trs-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO tracking_retarget_settings
         (ownerId, storeId, enabled, whatsappPhoneId, whatsappTokenEncrypted,
          statusMessage, retargetMessage)
       VALUES (?, NULL, 0, ?, ?, 'probe', 'probe')`,
      [990001, `probe-${v.o}`, legacyEncrypt(plaintext)]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "tracking_retarget_settings",
      column: "whatsappTokenEncrypted",
      id,
      plaintext,
    });
  }

  // 7) store_connecteur_pixels.accessTokenEncrypted
  {
    const v = legacyValues(7);
    const plaintext = `probe-secret-${tag}-scp-${v.o}`;
    const [res] = await conn.execute(
      `INSERT INTO store_connecteur_pixels
         (connecteurId, label, pixelId, accessTokenEncrypted, enabled)
       VALUES (?, ?, ?, ?, 0)`,
      [
        990000 + Math.floor(Math.random() * 10000),
        `probe-${tag}-${v.o}`,
        `probe-pixel-${tag}-${v.o}`,
        legacyEncrypt(plaintext),
      ]
    );
    const id = Number((res as { insertId: number }).insertId);
    probes.push({
      table: "store_connecteur_pixels",
      column: "accessTokenEncrypted",
      id,
      plaintext,
    });
  }

  check("inserted legacy v1 probes in all 7 secret tables", probes.length === 7);

  let beforeOk = true;
  for (const probe of probes) {
    const payload = await readProbe(probe);
    try {
      beforeOk =
        beforeOk &&
        getSecretEnvelopeVersion(payload) === 1 &&
        decryptSecret(payload) === probe.plaintext;
    } catch {
      beforeOk = false;
    }
  }
  check("all legacy probes decrypt before rotation (v1)", beforeOk);

  const dry = runReencrypt("--dry-run");
  check(
    "re-encrypt --dry-run succeeds and reports v1 rows without unreadable rows",
    dry.status === 0 &&
      /v1_to_migrate=[1-9]/.test(dry.output) &&
      /unreadable=0/.test(dry.output)
  );
  check(
    "dry-run did not modify probes (still v1)",
    (await Promise.all(probes.map(readProbe))).every(
      p => getSecretEnvelopeVersion(p) === 1
    )
  );

  const applied = runReencrypt("--apply");
  check(
    "re-encrypt --apply succeeds with backup and zero remaining v1",
    applied.status === 0 &&
      /Backup OK/.test(applied.output) &&
      /remaining_v1=0/.test(applied.output) &&
      /unreadable=0/.test(applied.output)
  );

  let afterOk = true;
  for (const probe of probes) {
    const payload = await readProbe(probe);
    try {
      afterOk =
        afterOk &&
        getSecretEnvelopeVersion(payload) === 2 &&
        decryptSecret(payload) === probe.plaintext;
    } catch {
      afterOk = false;
    }
  }
  check("all probes are v2 and decrypt after rotation", afterOk);

  const second = runReencrypt("--apply");
  check(
    "second --apply is idempotent (nothing to re-encrypt, no legacy rows)",
    second.status === 0 &&
      /Nothing to re-encrypt/.test(second.output) &&
      !/Backup OK/.test(second.output)
  );

  const postDry = runReencrypt("--dry-run");
  check(
    "global dry-run after rotation has zero unreadable and zero legacy rows",
    postDry.status === 0 &&
      /unreadable=0/.test(postDry.output) &&
      /to_migrate=0/.test(postDry.output)
  );
  check(
    "no secret material appears in CLI output",
    !dry.output.includes("probe-secret-") &&
      !applied.output.includes("probe-secret-")
  );
} finally {
  const leftovers = await cleanupProbes();
  check("probe cleanup confirmed (0 leftover rows)", leftovers === 0);
  await conn.end();
}

const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
