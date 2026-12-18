export const FALLBACK_JWT_SECRET = "abdou-store-local-secret";
export const MIN_SECRET_KEY_BYTES = 32;
export const MIN_JWT_SECRET_LENGTH = MIN_SECRET_KEY_BYTES;

type EnvLike = Record<string, string | undefined>;

const HOST_PATTERN =
  /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/;

function keyByteLength(value: string): number {
  return Buffer.byteLength(value, "utf8");
}

function isWeakKey(value: string): boolean {
  if (new Set(value).size < 4) return true;
  return /^(.{1,8})\1+$/.test(value);
}

function checkRequiredKey(
  env: EnvLike,
  name: string,
  errors: string[]
): string {
  const value = (env[name] ?? "").trim();
  if (!value) {
    errors.push(`${name} is required in production`);
  } else if (keyByteLength(value) < MIN_SECRET_KEY_BYTES) {
    errors.push(`${name} must be at least ${MIN_SECRET_KEY_BYTES} bytes`);
  } else if (isWeakKey(value)) {
    errors.push(`${name} is too weak (repeated or low-variety key)`);
  }
  return value;
}

export function validateProductionEnv(env: EnvLike = process.env): string[] {
  if (env.NODE_ENV !== "production") return [];

  const errors: string[] = [];

  const jwt = checkRequiredKey(env, "JWT_SECRET", errors);
  if (jwt === FALLBACK_JWT_SECRET) {
    errors.push("JWT_SECRET must not use the development fallback value");
  }

  const encryptionKey = checkRequiredKey(
    env,
    "SECRETS_ENCRYPTION_KEY",
    errors
  );
  const mediaSigningKey = checkRequiredKey(env, "MEDIA_SIGNING_KEY", errors);

  if (jwt && encryptionKey && jwt === encryptionKey) {
    errors.push("SECRETS_ENCRYPTION_KEY must differ from JWT_SECRET");
  }
  if (jwt && mediaSigningKey && jwt === mediaSigningKey) {
    errors.push("MEDIA_SIGNING_KEY must differ from JWT_SECRET");
  }
  if (
    encryptionKey &&
    mediaSigningKey &&
    encryptionKey === mediaSigningKey
  ) {
    errors.push("MEDIA_SIGNING_KEY must differ from SECRETS_ENCRYPTION_KEY");
  }

  const databaseUrl = (env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    errors.push("DATABASE_URL is required in production");
  } else {
    try {
      const parsed = new URL(databaseUrl);
      if (parsed.protocol !== "mysql:" && parsed.protocol !== "mysql2:") {
        errors.push("DATABASE_URL must be a mysql:// URL");
      }
    } catch {
      errors.push("DATABASE_URL must be a valid URL");
    }
  }

  const domainRaw = (env.APP_BASE_DOMAIN ?? "").trim().toLowerCase();
  if (!domainRaw) {
    errors.push("APP_BASE_DOMAIN is required in production");
  } else {
    const host = domainRaw
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .replace(/\.+$/, "");
    if (!HOST_PATTERN.test(host) || !host.split(":")[0].includes(".")) {
      errors.push("APP_BASE_DOMAIN must be a valid domain");
    }
  }

  return errors;
}

export function assertProductionEnv(env: EnvLike = process.env): void {
  const errors = validateProductionEnv(env);
  if (errors.length) {
    throw new Error(
      `Refusing to start in production: ${errors.join("; ")}`
    );
  }
}
