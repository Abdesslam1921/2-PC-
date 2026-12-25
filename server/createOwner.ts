import { validateNewPassword } from "./passwordReset";

export type CreateOwnerOptions = {
  email: string | null;
  name: string | null;
  storeName: string | null;
  slug: string | null;
  apply: boolean;
  passwordStdin: boolean;
  help: boolean;
};

export type ResolvedCreateOwnerInput = {
  email: string;
  name: string;
  storeName: string;
  slug: string;
};

export type CreateOwnerEmptyState = {
  users: number;
  stores: number;
};

export type CreateOwnerDeps = {
  countExisting: () => Promise<CreateOwnerEmptyState>;
  hashPassword: (password: string) => Promise<string>;
  insertOwner: (input: {
    openId: string;
    name: string;
    email: string;
    passwordHash: string;
  }) => Promise<{ id: number }>;
  createStore: (input: {
    ownerId: number;
    name: string;
    slug: string;
  }) => Promise<{ id: number; slug: string; name: string }>;
  deleteOwnerOnFailure?: (userId: number) => Promise<void>;
  generatorOpenId?: () => string;
  log: (line: string) => void;
};

export type CreateOwnerResult = {
  applied: boolean;
  userId: number | null;
  storeId: number | null;
  storeSlug: string | null;
};

export class CreateOwnerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CreateOwnerError";
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
const RESERVED_SLUGS = new Set(["store-1", "www"]);

export function parseCreateOwnerArgs(argv: string[]): CreateOwnerOptions {
  const options: CreateOwnerOptions = {
    email: null,
    name: null,
    storeName: null,
    slug: null,
    apply: false,
    passwordStdin: false,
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
    if (arg === "--password-stdin") {
      options.passwordStdin = true;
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
      { flag: "--name", apply: value => (options.name = value) },
      { flag: "--store-name", apply: value => (options.storeName = value) },
      { flag: "--slug", apply: value => (options.slug = value) },
    ];
    const matched = valueKeys.find(item => arg === item.flag);
    if (matched) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new CreateOwnerError(`القيمة مفقودة بعد ${matched.flag}`);
      }
      matched.apply(value);
      index += 1;
      continue;
    }
    const inline = arg.match(/^--(email|name|store-name|slug)=(.+)$/);
    if (inline) {
      const value = inline[2];
      if (inline[1] === "email") options.email = value;
      else if (inline[1] === "name") options.name = value;
      else if (inline[1] === "store-name") options.storeName = value;
      else options.slug = value;
      continue;
    }
    throw new CreateOwnerError(`وسيط غير معروف: ${arg}`);
  }
  return options;
}

export function deriveStoreSlug(email: string): string {
  const local = email.trim().toLowerCase().split("@")[0] ?? "";
  const slug = local
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return slug || "owner-store";
}

export function validateOwnerEmail(email: string): string | null {
  const value = email.trim().toLowerCase();
  if (!value) return "البريد الإلكتروني مطلوب.";
  if (value.length > 320) return "البريد الإلكتروني طويل جدًا.";
  if (!EMAIL_RE.test(value)) return "بريد إلكتروني غير صالح.";
  return null;
}

export function validateOwnerStoreSlug(slug: string): string | null {
  const value = slug.trim().toLowerCase();
  if (!value) return "معرّف المتجر (slug) مطلوب.";
  if (!SLUG_RE.test(value)) {
    return "معرّف المتجر يجب أن يستخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات فقط (حتى 80 حرفًا).";
  }
  if (RESERVED_SLUGS.has(value)) {
    return "معرّف المتجر محجوز ولا يمكن استخدامه.";
  }
  return null;
}

export function validateOwnerName(name: string): string | null {
  const value = name.trim();
  if (!value) return "اسم المالك مطلوب.";
  if (value.length > 160) return "اسم المالك طويل جدًا.";
  return null;
}

export function validateStoreName(name: string): string | null {
  const value = name.trim();
  if (!value) return "اسم المتجر مطلوب.";
  if (value.length > 160) return "اسم المتجر طويل جدًا.";
  return null;
}

export function resolveCreateOwnerInput(
  options: CreateOwnerOptions
): ResolvedCreateOwnerInput {
  const email = (options.email ?? "").trim().toLowerCase();
  const emailProblem = validateOwnerEmail(email);
  if (emailProblem) throw new CreateOwnerError(emailProblem);

  const name = (options.name ?? "مالك المتجر").trim();
  const nameProblem = validateOwnerName(name);
  if (nameProblem) throw new CreateOwnerError(nameProblem);

  const storeName = (options.storeName ?? "متجري").trim();
  const storeNameProblem = validateStoreName(storeName);
  if (storeNameProblem) throw new CreateOwnerError(storeNameProblem);

  const slug = (options.slug ?? deriveStoreSlug(email)).trim().toLowerCase();
  const slugProblem = validateOwnerStoreSlug(slug);
  if (slugProblem) throw new CreateOwnerError(slugProblem);

  return { email, name, storeName, slug };
}

export function validateOwnerPassword(password: string): string | null {
  return validateNewPassword(password);
}

export async function runCreateOwner(
  input: { options: CreateOwnerOptions; password: string | null },
  deps: CreateOwnerDeps
): Promise<CreateOwnerResult> {
  const resolved = resolveCreateOwnerInput(input.options);
  const existing = await deps.countExisting();
  if (existing.users > 0 || existing.stores > 0) {
    throw new CreateOwnerError(
      `القاعدة ليست فارغة (مستخدمون: ${existing.users} · متاجر: ${existing.stores}). لم تُكتب أي تغييرات.`
    );
  }

  if (!input.options.apply) {
    deps.log(`البريد: ${resolved.email}`);
    deps.log(`اسم المالك: ${resolved.name}`);
    deps.log(`اسم المتجر: ${resolved.storeName}`);
    deps.log(`معرّف المتجر: ${resolved.slug}`);
    deps.log("dry-run: لم تُكتب أي تغييرات. أضف --apply للتطبيق.");
    return { applied: false, userId: null, storeId: null, storeSlug: null };
  }

  const password = input.password ?? "";
  const passwordProblem = validateOwnerPassword(password);
  if (passwordProblem) throw new CreateOwnerError(passwordProblem);

  const passwordHash = await deps.hashPassword(password);
  const openId = (deps.generatorOpenId ?? (() => `owner_${Date.now()}`))();
  let owner: { id: number };
  try {
    owner = await deps.insertOwner({
      openId,
      name: resolved.name,
      email: resolved.email,
      passwordHash,
    });
  } catch {
    throw new CreateOwnerError("تعذّر إنشاء حساب المالك.");
  }

  try {
    const store = await deps.createStore({
      ownerId: owner.id,
      name: resolved.storeName,
      slug: resolved.slug,
    });
    deps.log(
      `تم إنشاء المالك: id=${owner.id} · البريد=${resolved.email}`
    );
    deps.log(
      `تم إنشاء المتجر: id=${store.id} · slug=${store.slug} · الاسم=${store.name}`
    );
    deps.log("كلمة المرور مخزّنة كـhash فقط ولم تُسجَّل في المخرجات.");
    return {
      applied: true,
      userId: owner.id,
      storeId: store.id,
      storeSlug: store.slug,
    };
  } catch {
    if (deps.deleteOwnerOnFailure) {
      try {
        await deps.deleteOwnerOnFailure(owner.id);
      } catch {
        /* best-effort rollback */
      }
    }
    throw new CreateOwnerError(
      "تعذّر إنشاء المتجر؛ تم التراجع عن حساب المالك الجديد."
    );
  }
}
