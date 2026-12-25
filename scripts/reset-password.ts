/**
 * Local-only password reset for a single account (no migration, no email).
 *
 * Dry-run is the default. Use --apply to write:
 *   pnpm exec tsx scripts/reset-password.ts --email owner@example.com
 *   pnpm exec tsx scripts/reset-password.ts --email owner@example.com --apply
 *   pnpm exec tsx scripts/reset-password.ts --email owner@example.com --password 'new-password' --apply
 *   pnpm exec tsx scripts/reset-password.ts --open-id email_xxx --apply
 *
 * The stored passwordHash changes, so every existing session JWT (validated
 * against the hash-derived pwv claim) is invalidated automatically.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createConnection, type RowDataPacket } from "mysql2/promise";
import {
  generateTemporaryPassword,
  parseResetPasswordArgs,
  validateNewPassword,
} from "../server/passwordReset";

const USAGE = `الاستخدام:
  pnpm exec tsx scripts/reset-password.ts --email <email> [--password <password>] [--apply]
  pnpm exec tsx scripts/reset-password.ts --open-id <openId> [--password <password>] [--apply]

بدون --apply: فحص فقط (dry-run) ولا كتابة.
بدون --password: تُولَّد كلمة مرور مؤقتة وتُطبع مرة واحدة عند --apply.`;

async function main() {
  let options;
  try {
    options = parseResetPasswordArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }

  if (options.help) {
    console.log(USAGE);
    return;
  }
  if (Boolean(options.email) === Boolean(options.openId)) {
    console.error("أدخل --email أو --open-id (واحدًا فقط).");
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  if (options.password) {
    const problem = validateNewPassword(options.password);
    if (problem) {
      console.error(problem);
      process.exitCode = 2;
      return;
    }
  }

  const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    console.error("DATABASE_URL is not configured");
    process.exitCode = 1;
    return;
  }

  const email = options.email?.trim().toLowerCase() ?? null;
  const conn = await createConnection(databaseUrl);
  try {
    const where = email ? "email = ?" : "openId = ?";
    const value = email ?? options.openId ?? "";
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT id, openId, email, name, passwordHash FROM users WHERE ${where} LIMIT 2`,
      [value]
    );
    if (rows.length === 0) {
      console.error("لم يتم العثور على حساب مطابق.");
      process.exitCode = 1;
      return;
    }
    if (rows.length > 1) {
      console.error("وجدت أكثر من حساب بهذا البريد؛ استخدم --open-id.");
      process.exitCode = 1;
      return;
    }
    const user = rows[0] as {
      id: number;
      openId: string;
      email: string | null;
      name: string | null;
      passwordHash: string | null;
    };
    console.log(
      `الحساب: id=${user.id} · openId=${user.openId} · email=${user.email ?? "-"} · يوجد كلمة سر: ${user.passwordHash ? "نعم" : "لا"}`
    );
    if (!options.apply) {
      console.log("dry-run: لم تُكتب أي تغييرات. أضف --apply للتطبيق.");
      return;
    }

    const generated = !options.password;
    const password = options.password ?? generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await conn.execute(
      "UPDATE users SET passwordHash = ?, lastSignedIn = NOW(), updatedAt = NOW() WHERE id = ?",
      [passwordHash, user.id]
    );
    const affected = Number((result as { affectedRows?: number }).affectedRows ?? 0);
    if (affected !== 1) {
      console.error("فشل تحديث الحساب (affectedRows != 1).");
      process.exitCode = 1;
      return;
    }
    console.log("تم تغيير كلمة المرور. كل الجلسات القديمة أصبحت غير صالحة.");
    if (generated) {
      console.log(`كلمة المرور المؤقتة (تُعرض مرة واحدة): ${password}`);
    }
  } finally {
    await conn.end();
  }
}

main().catch(error => {
  console.error("فشل إعادة التعيين:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
