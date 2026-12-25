import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  askBuyerChatbot: vi.fn(async () => "رد آمن"),
  askMediaBuyingAi: vi.fn(async () => ({ reply: "ok" })),
  analyzeProfitabilityCampaigns: vi.fn(async () => ({ available: false })),
}));

vi.mock("../chatbot", () => ({
  askBuyerChatbot: mocks.askBuyerChatbot,
  askStoreOwnerChatbot: vi.fn(async () => "owner"),
}));
vi.mock("../mediaBuyingAi", () => ({
  askMediaBuyingAi: mocks.askMediaBuyingAi,
  prepareCampaignDraft: vi.fn(async () => ({})),
}));
vi.mock("../profitabilityAi", () => ({
  analyzeProfitabilityCampaigns: mocks.analyzeProfitabilityCampaigns,
}));

import { appRouter } from "../routers";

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

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_FEATURES_ENABLED", "");
});

afterEach(() => vi.unstubAllEnvs());

describe("AI API kill switch", () => {
  it("blocks AI procedures when disabled without touching AI providers", async () => {
    const caller = appRouter.createCaller(context());
    const message = [{ role: "user" as const, content: "مرحبا" }];

    await expect(caller.chatbot.buyer({ messages: message })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    await expect(caller.chatbot.owner({ messages: message })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    await expect(
      caller.mediaBuying.ask({ messages: message })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.mediaBuying.preview({ messages: message })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(caller.profitability.analyzeCampaigns()).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    await expect(
      caller.sharkCod.generateRecommendations()
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.sharkCod.generateProductRecommendations({ productId: 1 })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.sharkCod.generateWilayaRecommendations()
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.sharkCod.generateCroAudit()
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.templates.generate({ prompt: "قالب متجر عصري للمنتجات" })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.stores.generateFromPrompt({ prompt: "متجر ملابس نسائية أنيق" })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.abTesting.generate({ productId: 1 })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(
      caller.landings.createAiDraft({
        productId: 7,
        pageLength: "short",
        settings: {},
      })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });

    expect(mocks.askBuyerChatbot).not.toHaveBeenCalled();
    expect(mocks.askMediaBuyingAi).not.toHaveBeenCalled();
    expect(mocks.analyzeProfitabilityCampaigns).not.toHaveBeenCalled();
  });

  it("allows AI procedures only when AI_FEATURES_ENABLED=true", async () => {
    vi.stubEnv("AI_FEATURES_ENABLED", "true");
    const caller = appRouter.createCaller(context());
    await expect(
      caller.chatbot.buyer({
        messages: [{ role: "user", content: "مرحبا" }],
      })
    ).resolves.toBe("رد آمن");
    expect(mocks.askBuyerChatbot).toHaveBeenCalledTimes(1);
  });
});
