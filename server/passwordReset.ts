import { randomBytes } from "node:crypto";

export type ResetPasswordOptions = {
  email: string | null;
  openId: string | null;
  password: string | null;
  apply: boolean;
  help: boolean;
};

export function parseResetPasswordArgs(argv: string[]): ResetPasswordOptions {
  const options: ResetPasswordOptions = {
    email: null,
    openId: null,
    password: null,
    apply: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") {
      options.apply = true;
      continue;
    }
    if (arg === "--dry-run") {
      options.apply = false;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    const valueKeys: Array<{
      flag: string;
      apply: (value: string) => void;
    }> = [
      { flag: "--email", apply: value => (options.email = value) },
      { flag: "--open-id", apply: value => (options.openId = value) },
      { flag: "--password", apply: value => (options.password = value) },
    ];
    const matched = valueKeys.find(item => arg === item.flag);
    if (matched) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`القيمة مفقودة بعد ${matched.flag}`);
      }
      matched.apply(value);
      index += 1;
      continue;
    }
    const inline = arg.match(/^--(email|open-id|password)=(.+)$/);
    if (inline) {
      const value = inline[2];
      if (inline[1] === "email") options.email = value;
      else if (inline[1] === "open-id") options.openId = value;
      else options.password = value;
      continue;
    }
    throw new Error(`وسيط غير معروف: ${arg}`);
  }
  return options;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 8) return "كلمة المرور يجب أن تكون 8 أحرف على الأقل.";
  if (password.length > 128) return "كلمة المرور طويلة جدًا (الحد 128).";
  return null;
}

export function generateTemporaryPassword(bytes = 18): string {
  return randomBytes(bytes).toString("base64url");
}
