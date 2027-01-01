import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  createStore: vi.fn(),
  getDb: vi.fn(),
}));

vi.mock("../db", async importOriginal => {
  const actual = await importOriginal<typeof import("../db")>();
  return {
    ...actual,
    getDb: mocks.getDb,
  };
});

vi.mock("../storeCreation", () => ({
  createStoreWithDefaultStorefront: mocks.createStore,
}));

import { appRouter } from "../routers";

function dbWithNoExistingStore() {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [],
        }),
      }),
    }),
  };
}

function makeContext(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "merchant-42",
      name: "Merchant",
      email: "merchant@example.com",
      role: "merchant",
      onboardingStatus: "completed",
      preferredLocale: "ar",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as TrpcContext["user"],
    store: null,
    storeId: null,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("stores.create template catalog validation", () => {
  it("rejects an unknown/random templateId", async () => {
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.stores.create({
        name: "Test Store",
        slug: "test-store",
        language: "dz-ar",
        templateId: "random-template",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects legacy StoreCreate ids that are not in the storefront catalog", async () => {
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.stores.create({
        name: "Test Store",
        slug: "test-store",
        language: "dz-ar",
        templateId: "nordic-market",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects a missing or empty templateId", async () => {
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.stores.create({
        name: "Test Store",
        slug: "test-store",
        language: "dz-ar",
        templateId: "",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("accepts a known storefront template id and reaches the handler", async () => {
    mocks.getDb.mockResolvedValue(dbWithNoExistingStore());
    mocks.createStore.mockResolvedValueOnce({
      id: 5,
      name: "Test Store",
      slug: "test-store",
    });
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.stores.create({
        name: "Test Store",
        slug: "test-store",
        language: "dz-ar",
        templateId: "modern",
      })
    ).resolves.toMatchObject({ id: 5, slug: "test-store" });
  });

  it("maps a slug unique-constraint race to a clear CONFLICT without an alternative slug", async () => {
    mocks.getDb.mockResolvedValue(dbWithNoExistingStore());
    mocks.createStore.mockRejectedValueOnce(
      Object.assign(new Error("Duplicate entry"), {
        code: "ER_DUP_ENTRY",
        errno: 1062,
      })
    );
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.stores.create({
        name: "Test Store",
        slug: "taken-race",
        language: "dz-ar",
        templateId: "modern",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "هذا الرابط مستخدم بالفعل.",
    });
  });
});
