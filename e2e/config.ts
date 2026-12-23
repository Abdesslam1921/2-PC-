import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const ARTIFACTS_ROOT = path.join(ROOT, "e2e-artifacts");
export const RUN_ID = `${new Date()
  .toISOString()
  .replace(/[-:T]/g, "")
  .slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
export const RUN_SHORT = RUN_ID.replace(/[^a-z0-9]/gi, "").toLowerCase();
export const E2E_PORT = Number(process.env.E2E_PORT || 3617);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
export const E2E_DOMAIN = process.env.APP_BASE_DOMAIN || "localtest.me";
export const OWNER_OPEN_ID = `e2e-owner-${RUN_ID}`;
export const OWNER_EMAIL = `${OWNER_OPEN_ID}@e2e.invalid`;
export const OWNER_NAME = "E2E Owner";
export const STOREFRONT_HOST = (slug: string) =>
  `http://${slug}.${E2E_DOMAIN}:${E2E_PORT}`;
export const ARTIFACTS_RUN_DIR = path.join(ARTIFACTS_ROOT, RUN_ID);

export function ensureArtifactsDir(...parts: string[]) {
  const dir = path.join(ARTIFACTS_RUN_DIR, ...parts);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required for e2e.");
  const parsed = new URL(url);
  if (!/dev/i.test(parsed.pathname)) {
    throw new Error(
      `Refusing to run e2e against non-development database "${parsed.pathname}".`
    );
  }
  return url;
}
