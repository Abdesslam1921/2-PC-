import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  getAiSettings: vi.fn(),
  saveAiSettings: vi.fn(),
}));

vi.mock("../db", () => ({
  getAiSettings: mocks.getAiSettings,
  saveAiSettings: mocks.saveAiSettings,
}));

import { appRouter } from "../routers";

const SECRET = "sk-live-secret-do-not-expose";

function context(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "store-owner",
      email: "owner@example.com",
      name: "Store Owner",
      loginMethod: "email",
      passwordHash: null,
      googleId: null,
      avatarUrl: null,
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    store: {
      id: 7,
      ownerId: 42,
      name: "متجر",
      slug: "store",
      language: "dz-ar",
      templateId: null,
      aiStyleConfig: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    storeId: 7,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const row = {
  id: 1,
  ownerId: 42,
  storeId: 7,
  provider: "openai",
  apiKey: SECRET,
  apiUrl: "https://api.example.com",
  model: "gpt-test",
  createdAt: new Date(),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_FEATURES_ENABLED", "false");
  mocks.getAiSettings.mockResolvedValue(row);
  mocks.saveAiSettings.mockResolvedValue(row);
});

afterEach(() => vi.unstubAllEnvs());

describe("sharkCod AI settings never leak apiKey", () => {
  it("returns sanitized settings metadata without apiKey", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.sharkCod.aiSettings();
    expect(result).toEqual({
      configured: true,
      provider: "openai",
      apiUrl: "https://api.example.com",
      model: "gpt-test",
      updatedAt: row.updatedAt,
    });
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect("apiKey" in result).toBe(false);
  });

  it("sanitizes saveAiSettings output and blocks saving when AI is off", async () => {
    const caller = appRouter.createCaller(context());
    const input = {
      provider: "openai",
      apiKey: SECRET,
      apiUrl: "https://api.example.com",
      model: "gpt-test",
    };
    await expect(caller.sharkCod.saveAiSettings(input)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    vi.stubEnv("AI_FEATURES_ENABLED", "true");
    const saved = await caller.sharkCod.saveAiSettings(input);
    expect("apiKey" in saved).toBe(false);
    expect(JSON.stringify(saved)).not.toContain(SECRET);
    expect(saved.configured).toBe(true);
  });
});
