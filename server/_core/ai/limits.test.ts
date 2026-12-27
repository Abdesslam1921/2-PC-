import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertAiFeatureQuota,
  defaultAiUsageFilePath,
  getMonthlyUsage,
  legacyAiUsageFilePath,
  migrateLegacyUsageFile,
  recordAiFeatureUsage,
} from "./limits";
import { resetRateLimits } from "../rateLimit";

function tempUsageFile() {
  return path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "abdou-ai-limits-")),
    "usage.json"
  );
}

describe("AI per-feature rate limits and monthly caps", () => {
  let usageFile: string;

  beforeEach(() => {
    resetRateLimits();
    usageFile = tempUsageFile();
    vi.stubEnv("AI_USAGE_FILE", usageFile);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetRateLimits();
  });

  it("enforces the 15-minute rate limit per feature scope", () => {
    const env = {
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_RATE_LIMIT: "2",
      CHAT_BUYER_MONTHLY_CAP: "100",
      GEMINI_API_KEY: "k",
      AI_USAGE_FILE: usageFile,
    };
    const now = Date.UTC(2026, 11, 27, 10, 0, 0);
    assertAiFeatureQuota("chat_buyer", { scopeKey: "1.1.1.1", now, env });
    recordAiFeatureUsage("chat_buyer", { now, env });
    assertAiFeatureQuota("chat_buyer", { scopeKey: "1.1.1.1", now, env });
    recordAiFeatureUsage("chat_buyer", { now, env });
    expect(() =>
      assertAiFeatureQuota("chat_buyer", { scopeKey: "1.1.1.1", now, env })
    ).toThrowError(/حد الطلبات/);

    // Another IP has its own rate bucket and still shares the monthly cap.
    assertAiFeatureQuota("chat_buyer", { scopeKey: "2.2.2.2", now, env });
    recordAiFeatureUsage("chat_buyer", { now, env });
    expect(getMonthlyUsage("chat_buyer", now, env)).toBe(3);
  });

  it("enforces the monthly cap and resets on the next month", () => {
    const env = {
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_RATE_LIMIT: "100",
      CHAT_BUYER_MONTHLY_CAP: "2",
      GEMINI_API_KEY: "k",
      AI_USAGE_FILE: usageFile,
    };
    const now = Date.UTC(2026, 11, 27, 10, 0, 0);
    assertAiFeatureQuota("chat_buyer", { scopeKey: "ip", now, env });
    recordAiFeatureUsage("chat_buyer", { now, env });
    assertAiFeatureQuota("chat_buyer", { scopeKey: "ip", now, env });
    recordAiFeatureUsage("chat_buyer", { now, env });
    expect(() =>
      assertAiFeatureQuota("chat_buyer", { scopeKey: "ip", now, env })
    ).toThrowError(/السقف الشهري/);
    expect(getMonthlyUsage("chat_buyer", now, env)).toBe(2);

    const nextMonth = Date.UTC(2027, 0, 2, 10, 0, 0);
    expect(
      assertAiFeatureQuota("chat_buyer", { scopeKey: "ip", now: nextMonth, env })
    ).toMatchObject({ usedThisMonth: 0 });
  });

  it("keeps the default usage ledger outside the public file_storage directory", () => {
    const root = path.join(os.tmpdir(), "abdou-store-root");
    const filePath = defaultAiUsageFilePath(root);
    expect(filePath).toBe(path.join(root, ".ai-usage", "ai-usage.json"));
    expect(filePath.startsWith(path.join(root, "file_storage"))).toBe(false);
  });

  it("migrates a legacy file_storage/ai-usage.json file outside file_storage", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "abdou-ai-migrate-"));
    const legacy = legacyAiUsageFilePath(root);
    const next = defaultAiUsageFilePath(root);
    fs.mkdirSync(path.dirname(legacy), { recursive: true });
    fs.writeFileSync(
      legacy,
      JSON.stringify({ "2026-12": { landing_ai: { count: 3 } } }),
      "utf8"
    );
    expect(migrateLegacyUsageFile(next, legacy)).toBe(true);
    expect(fs.existsSync(legacy)).toBe(false);
    expect(fs.existsSync(next)).toBe(true);
    expect(JSON.parse(fs.readFileSync(next, "utf8"))["2026-12"].landing_ai.count).toBe(3);
    // Idempotent when nothing else is left to migrate.
    expect(migrateLegacyUsageFile(next, legacy)).toBe(false);
  });

  it("keeps separate counters per feature and persists them to the usage file", () => {
    const base = {
      CHAT_BUYER_ENABLED: "true",
      CHAT_OWNER_ENABLED: "true",
      GEMINI_API_KEY: "k",
      AI_USAGE_FILE: usageFile,
    };
    const now = Date.UTC(2026, 11, 27, 10, 0, 0);
    assertAiFeatureQuota("chat_buyer", { now, env: base });
    recordAiFeatureUsage("chat_buyer", { now, env: base });
    assertAiFeatureQuota("chat_buyer", { now, env: base });
    recordAiFeatureUsage("chat_buyer", { now, env: base });
    assertAiFeatureQuota("chat_owner", { now, env: base });
    recordAiFeatureUsage("chat_owner", { now, env: base });
    expect(getMonthlyUsage("chat_buyer", now, base)).toBe(2);
    expect(getMonthlyUsage("chat_owner", now, base)).toBe(1);
    const persisted = JSON.parse(fs.readFileSync(usageFile, "utf8"));
    expect(persisted["2026-12"].chat_buyer.count).toBe(2);
    expect(persisted["2026-12"].chat_owner.count).toBe(1);
  });
});
