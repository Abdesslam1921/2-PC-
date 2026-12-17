export const FALLBACK_JWT_SECRET = "abdou-store-local-secret";
export const MIN_JWT_SECRET_LENGTH = 32;

type EnvLike = Record<string, string | undefined>;

const HOST_PATTERN =
  /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/;

export function validateProductionEnv(env: EnvLike = process.env): string[] {
  if (env.NODE_ENV !== "production") return [];

  const errors: string[] = [];

  const jwt = (env.JWT_SECRET ?? "").trim();
  if (!jwt) {
    errors.push("JWT_SECRET is required in production");
  } else if (jwt === FALLBACK_JWT_SECRET) {
    errors.push("JWT_SECRET must not use the development fallback value");
  } else if (jwt.length < MIN_JWT_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`
    );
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
