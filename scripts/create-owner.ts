/**
 * Bootstrap the owner account and its store on an EMPTY database (no migration).
 *
 * Dry-run is the default. Use --apply to write:
 *   OWNER_PASSWORD='...' pnpm exec tsx scripts/create-owner.ts --email owner@example.com
 *   OWNER_PASSWORD='...' pnpm exec tsx scripts/create-owner.ts --email owner@example.com --apply
 *   pnpm exec tsx scripts/create-owner.ts --email owner@example.com --password-stdin --apply < password.txt
 *
 * The password is read from OWNER_PASSWORD or stdin only. It is never accepted
 * as a command-line value and is never printed or logged anywhere. Only its
 * bcrypt hash is stored.
 *
 * The store is created through the single DB-layer path
 * `createStoreWithDefaultStorefront` so the initial published Modern storefront
 * is bootstrapped atomically with the store row.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createConnection, type RowDataPacket } from "mysql2/promise";
import { nanoid } from "nanoid";
import {
  CreateOwnerError,
  parseCreateOwnerArgs,
  resolveCreateOwnerInput,
  runCreateOwner,
  validateOwnerPassword,
} from "../server/createOwner";
import { createStoreWithDefaultStorefront } from "../server/storeCreation";

const USAGE = `الاستخدام:
  OWNER_PASSWORD='...' pnpm exec tsx scripts/create-owner.ts --email <email> [--name <name>] [--store-name <name>] [--slug <slug>] [--apply]
  pnpm exec tsx scripts/create-owner.ts --email <email> --password-stdin [--apply] < <file>

بدون --apply: فحص فقط (dry-run) ولا كتابة.
كلمة المرور تُقرأ من المتغير OWNER_PASSWORD أو من stdin عبر --password-stdin ولا تُطبع أبدًا.
العملية ترفض العمل على قاعدة غير فارغة.`;

async function readPasswordFromStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks)
    .toString("utf8")
    .replace(/\r?\n$/, "");
}

async function main(): Promise<number> {
  let options;
  try {
    options = parseCreateOwnerArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    return 2;
  }

  if (options.help) {
    console.log(USAGE);
    return 0;
  }

  let resolved;
  try {
    resolved = resolveCreateOwnerInput(options);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    return 2;
  }

  const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    console.error("DATABASE_URL is not configured");
    return 1;
  }

  let password: string | null = null;
  if (options.passwordStdin) {
    password = await readPasswordFromStdin();
  } else if (Object.prototype.hasOwnProperty.call(process.env, "OWNER_PASSWORD")) {
    password = process.env.OWNER_PASSWORD ?? "";
  }

  if (password !== null) {
    const problem = validateOwnerPassword(password);
    if (problem) {
      console.error(problem);
      return 2;
    }
  } else if (options.apply && !options.passwordStdin) {
    console.error(
      "أدخل كلمة المرور عبر المتغير OWNER_PASSWORD أو عبر --password-stdin (لا تُمرَّر كوسيط سطر أوامر)."
    );
    return 2;
  }

  const conn = await createConnection(databaseUrl);
  try {
    const [userRows] = await conn.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS count FROM users"
    );
    const [storeRows] = await conn.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS count FROM stores"
    );
    const existing = {
      users: Number((userRows[0] as { count?: number } | undefined)?.count ?? 0),
      stores: Number((storeRows[0] as { count?: number } | undefined)?.count ?? 0),
    };

    await runCreateOwner(
      { options, password },
      {
        countExisting: async () => existing,
        hashPassword: password => bcrypt.hash(password, 10),
        insertOwner: async input => {
          const [result] = await conn.execute(
            `INSERT INTO users (openId, name, email, loginMethod, passwordHash, role, lastSignedIn)
             VALUES (?, ?, ?, 'password', ?, 'super_admin', NOW())`,
            [input.openId, input.name, input.email, input.passwordHash]
          );
          const id = Number(
            (result as { insertId?: number } | undefined)?.insertId ?? 0
          );
          if (!id) throw new Error("Failed to insert owner");
          return { id };
        },
        createStore: async input => {
          const store = await createStoreWithDefaultStorefront({
            ownerId: input.ownerId,
            name: input.name,
            slug: input.slug,
            language: "dz-ar",
            isActive: true,
            storefront: {
              source: "store_creation",
              note: "create-owner",
            },
          });
          return { id: store.id, slug: store.slug, name: store.name };
        },
        deleteOwnerOnFailure: async userId => {
          await conn.execute("DELETE FROM users WHERE id = ?", [userId]);
        },
        generatorOpenId: () => `owner_${nanoid(24)}`,
        log: line => console.log(line),
      }
    );
    return 0;
  } catch (error) {
    if (error instanceof CreateOwnerError) {
      console.error(error.message);
      return 1;
    }
    console.error(
      "فشل إنشاء المالك:",
      error instanceof Error ? error.message : "خطأ غير معروف"
    );
    return 1;
  } finally {
    await conn.end();
  }
}

main()
  .then(code => {
    process.exitCode = code;
    // Drizzle's pool created by createStoreWithDefaultStorefront keeps the
    // event loop alive after --apply; exit only after the connection/logs are
    // flushed so CLI runs terminate cleanly.
    if (code === 0) process.exit(0);
  })
  .catch(error => {
    console.error(
      "فشل إنشاء المالك:",
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  });
