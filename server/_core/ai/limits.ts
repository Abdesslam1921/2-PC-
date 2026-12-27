import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TRPCError } from "@trpc/server";
import { checkRateLimit } from "../rateLimit";
import type { AiFeature } from "./features";
import { resolveAiFeature } from "./features";

export const AI_RATE_WINDOW_MS = 15 * 60 * 1000;

type UsageEntry = { count: number };
type UsageLedger = { [month: string]: { [feature: string]: UsageEntry } };

const memoryLedger: UsageLedger = {};

/**
 * The usage ledger must live OUTSIDE file_storage because that directory is
 * exposed publicly through /manus-storage. Default: <cwd>/.ai-usage/ai-usage.json
 * (override with AI_USAGE_FILE).
 */
export function defaultAiUsageFilePath(cwd: string = process.cwd()): string {
  return path.join(cwd, ".ai-usage", "ai-usage.json");
}

export function legacyAiUsageFilePath(cwd: string = process.cwd()): string {
  return path.join(cwd, "file_storage", "ai-usage.json");
}

export function migrateLegacyUsageFile(
  newPath: string,
  legacyPath: string
): boolean {
  if (!newPath || !legacyPath || newPath === legacyPath) return false;
  try {
    if (fs.existsSync(newPath) || !fs.existsSync(legacyPath)) return false;
    fs.mkdirSync(path.dirname(newPath), { recursive: true });
    try {
      fs.renameSync(legacyPath, newPath);
    } catch {
      fs.copyFileSync(legacyPath, newPath);
      fs.unlinkSync(legacyPath);
    }
    return true;
  } catch {
    return false;
  }
}

function usageFilePath(env: NodeJS.ProcessEnv): string {
  const configured = (env.AI_USAGE_FILE ?? "").trim();
  if (configured) return configured;
  const current = defaultAiUsageFilePath();
  migrateLegacyUsageFile(current, legacyAiUsageFilePath());
  return current;
}

function monthKey(now: number): string {
  const date = new Date(now);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function readLedger(env: NodeJS.ProcessEnv): UsageLedger {
  const filePath = usageFilePath(env);
  if (!filePath) return memoryLedger;
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? (parsed as UsageLedger) : {};
  } catch {
    return memoryLedger;
  }
}

function writeLedger(ledger: UsageLedger, env: NodeJS.ProcessEnv): void {
  const filePath = usageFilePath(env);
  if (!filePath) return;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ledger), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // Persistence is best-effort; the in-memory ledger still enforces the cap
    // for the current process.
    for (const [month, features] of Object.entries(ledger)) {
      memoryLedger[month] = { ...memoryLedger[month], ...features };
    }
  }
}

export function getMonthlyUsage(
  feature: AiFeature,
  now: number = Date.now(),
  env: NodeJS.ProcessEnv = process.env
): number {
  const ledger = readLedger(env);
  return ledger[monthKey(now)]?.[feature]?.count ?? 0;
}

export function resetAiUsageLimitsForTests(): void {
  for (const key of Object.keys(memoryLedger)) delete memoryLedger[key];
}

/**
 * Enforces per-feature rate limits (15-minute fixed window) and checks the
 * monthly usage cap BEFORE a provider call. Rate-limit attempts are counted
 * immediately, while monthly usage is recorded only after a successful
 * provider response (see recordAiFeatureUsage), so failed/invalid-key calls do
 * not consume the monthly cap.
 */
export function assertAiFeatureQuota(
  feature: AiFeature,
  options: {
    scopeKey?: string;
    now?: number;
    env?: NodeJS.ProcessEnv;
  } = {}
): { usedThisMonth: number; monthlyCap: number; rateLimit15m: number } {
  const env = options.env ?? process.env;
  const now = options.now ?? Date.now();
  const resolved = resolveAiFeature(feature, env);
  const scope = (options.scopeKey ?? "global").trim() || "global";

  const rateKey = `ai-rate:${feature}:${scope}`;
  if (!checkRateLimit(rateKey, resolved.rateLimit15m, AI_RATE_WINDOW_MS, now)) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message:
        "تم تجاوز حد الطلبات لهذه الميزة مؤقتًا. أعد المحاولة بعد قليل.",
    });
  }

  const ledger = readLedger(env);
  const month = monthKey(now);
  const used = ledger[month]?.[feature]?.count ?? 0;
  if (used >= resolved.monthlyCap) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "تم بلوغ السقف الشهري لاستعمال هذه الميزة. يمكن رفعه من إعدادات الخادم.",
    });
  }

  return {
    usedThisMonth: used,
    monthlyCap: resolved.monthlyCap,
    rateLimit15m: resolved.rateLimit15m,
  };
}

/** Records one successful provider call against the monthly cap ledger. */
export function recordAiFeatureUsage(
  feature: AiFeature,
  options: { now?: number; env?: NodeJS.ProcessEnv } = {}
): number {
  const env = options.env ?? process.env;
  const now = options.now ?? Date.now();
  const ledger = readLedger(env);
  const month = monthKey(now);
  if (!ledger[month]) ledger[month] = {};
  if (!ledger[month][feature]) ledger[month][feature] = { count: 0 };
  ledger[month][feature].count += 1;
  writeLedger(ledger, env);
  return ledger[month][feature].count;
}

/** Test helper: produce an isolated temp usage file path. */
export function createTempUsageFile(): string {
  return path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "abdou-ai-usage-")),
    "usage.json"
  );
}
