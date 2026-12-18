import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FALLBACK_JWT_SECRET,
  assertProductionEnv,
  validateProductionEnv,
} from "./productionEnvGuard";

const validProduction = {
  NODE_ENV: "production",
  JWT_SECRET: "s".repeat(43),
  SECRETS_ENCRYPTION_KEY: "e".repeat(43),
  MEDIA_SIGNING_KEY: "m".repeat(43),
  DATABASE_URL: "mysql://user:pass@db.example.com/app",
  APP_BASE_DOMAIN: "abdou-store.com",
};

describe("production environment guard", () => {
  it("refuses production without JWT_SECRET", () => {
    expect(() =>
      assertProductionEnv({ ...validProduction, JWT_SECRET: undefined })
    ).toThrow(/JWT_SECRET is required/);
    expect(() =>
      assertProductionEnv({ ...validProduction, JWT_SECRET: "   " })
    ).toThrow(/JWT_SECRET is required/);
  });

  it("refuses production with a weak JWT_SECRET", () => {
    expect(() =>
      assertProductionEnv({ ...validProduction, JWT_SECRET: "short-secret" })
    ).toThrow(/JWT_SECRET must be at least 32 bytes/);
    expect(() =>
      assertProductionEnv({ ...validProduction, JWT_SECRET: "x".repeat(31) })
    ).toThrow(/JWT_SECRET must be at least 32 bytes/);
  });

  it("refuses production with the fixed fallback JWT_SECRET", () => {
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        JWT_SECRET: FALLBACK_JWT_SECRET,
      })
    ).toThrow(/fallback/);
  });

  it("refuses production without SECRETS_ENCRYPTION_KEY or MEDIA_SIGNING_KEY", () => {
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        SECRETS_ENCRYPTION_KEY: undefined,
      })
    ).toThrow(/SECRETS_ENCRYPTION_KEY is required/);
    expect(() =>
      assertProductionEnv({ ...validProduction, MEDIA_SIGNING_KEY: "   " })
    ).toThrow(/MEDIA_SIGNING_KEY is required/);
  });

  it("refuses production with short encryption or media keys", () => {
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        SECRETS_ENCRYPTION_KEY: "e".repeat(31),
      })
    ).toThrow(/SECRETS_ENCRYPTION_KEY must be at least 32 bytes/);
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        MEDIA_SIGNING_KEY: "m".repeat(31),
      })
    ).toThrow(/MEDIA_SIGNING_KEY must be at least 32 bytes/);
  });

  it("refuses production when any two keys are identical", () => {
    const shared = "k".repeat(43);
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        JWT_SECRET: shared,
        SECRETS_ENCRYPTION_KEY: shared,
      })
    ).toThrow(/SECRETS_ENCRYPTION_KEY must differ from JWT_SECRET/);
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        JWT_SECRET: shared,
        MEDIA_SIGNING_KEY: shared,
      })
    ).toThrow(/MEDIA_SIGNING_KEY must differ from JWT_SECRET/);
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        SECRETS_ENCRYPTION_KEY: shared,
        MEDIA_SIGNING_KEY: shared,
      })
    ).toThrow(/MEDIA_SIGNING_KEY must differ from SECRETS_ENCRYPTION_KEY/);
  });

  it("refuses production without valid DATABASE_URL and APP_BASE_DOMAIN", () => {
    const errors = validateProductionEnv({
      ...validProduction,
      DATABASE_URL: "not-a-url",
      APP_BASE_DOMAIN: "localhost",
    });
    expect(errors).toContain("DATABASE_URL must be a valid URL");
    expect(errors).toContain("APP_BASE_DOMAIN must be a valid domain");
    expect(() =>
      assertProductionEnv({
        ...validProduction,
        DATABASE_URL: undefined,
        APP_BASE_DOMAIN: "   ",
      })
    ).toThrow(/DATABASE_URL is required.*APP_BASE_DOMAIN is required/);
  });

  it("keeps development serving without secrets or with a weak secret", () => {
    expect(
      validateProductionEnv({
        NODE_ENV: "development",
        JWT_SECRET: "",
        DATABASE_URL: "",
        APP_BASE_DOMAIN: "",
      })
    ).toEqual([]);
    expect(() =>
      assertProductionEnv({
        NODE_ENV: "development",
        JWT_SECRET: FALLBACK_JWT_SECRET,
      })
    ).not.toThrow();
  });

  it("accepts a complete production environment", () => {
    expect(validateProductionEnv(validProduction)).toEqual([]);
    expect(() => assertProductionEnv(validProduction)).not.toThrow();
  });

  it("has no fixed encryption/signing fallback and is wired into server startup", () => {
    const root = process.cwd();
    const secureSecrets = readFileSync(
      path.join(root, "server", "secureSecrets.ts"),
      "utf8"
    );
    const mediaSignature = readFileSync(
      path.join(root, "server", "_core", "mediaSignature.ts"),
      "utf8"
    );
    const index = readFileSync(
      path.join(root, "server", "_core", "index.ts"),
      "utf8"
    );
    expect(secureSecrets).not.toContain("abdou-store-local-secret");
    expect(mediaSignature).not.toContain("abdou-store-media-local-secret");
    expect(index).toContain("assertProductionEnv();");
  });
});
