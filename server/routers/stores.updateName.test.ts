import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  invalidatePublicConfig: vi.fn(),
}));

vi.mock("../db", () => ({ getDb: mocks.getDb }));
vi.mock("../storefrontPublicConfigCache", () => ({
  invalidatePublicConfig: mocks.invalidatePublicConfig,
}));

import { appRouter } from "../routers";

const storeRow = {
  id: 7,
  ownerId: 42,
  name: "متجر قديم",
  slug: "store",
  language: "dz-ar",
  templateId: null,
  aiStyleConfig: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function context(overrides: { storeId?: number | null } = {}): TrpcContext {
  const store = overrides.storeId === null ? null : { ...storeRow, id: overrides.storeId ?? 7 };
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
    store,
    storeId: store?.id ?? null,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function selectChain(rows: unknown[]) {
  return {
    from: () => ({
      where: () => ({
        limit: async () => rows,
      }),
    }),
  };
}

let lastUpdate: Record<string, unknown> | null;

beforeEach(() => {
  vi.clearAllMocks();
  lastUpdate = null;
  mocks.getDb.mockResolvedValue({
    select: vi
      .fn()
      .mockImplementationOnce(() => selectChain([{ id: 7 }]))
      .mockImplementationOnce(() =>
        selectChain([{ ...storeRow, name: "متجر جديد" }])
      ),
    update: vi.fn(() => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          lastUpdate = values;
        },
      }),
    })),
  });
});

afterEach(() => vi.clearAllMocks());

describe("stores.updateName", () => {
  it("updates the active owned store and invalidates its public config cache", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.stores.updateName({ name: "  متجر جديد  " });
    expect(lastUpdate).toEqual({ name: "متجر جديد" });
    expect(mocks.invalidatePublicConfig).toHaveBeenCalledWith(7);
    expect(result.name).toBe("متجر جديد");
  });

  it("rejects requests without an active store", async () => {
    const caller = appRouter.createCaller(context({ storeId: null }));
    await expect(
      caller.stores.updateName({ name: "متجر جديد" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.getDb).not.toHaveBeenCalled();
    expect(mocks.invalidatePublicConfig).not.toHaveBeenCalled();
  });

  it("enforces tenant ownership before updating", async () => {
    mocks.getDb.mockResolvedValue({
      select: vi.fn(() => selectChain([])),
      update: vi.fn(),
    });
    const caller = appRouter.createCaller(context());
    await expect(
      caller.stores.updateName({ name: "متجر مسروق" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.invalidatePublicConfig).not.toHaveBeenCalled();
  });

  it("validates the store name length", async () => {
    const caller = appRouter.createCaller(context());
    await expect(
      caller.stores.updateName({ name: "x" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller.stores.updateName({ name: "x".repeat(161) })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });
});
