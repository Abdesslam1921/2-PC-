import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  createStore: vi.fn(),
}));

vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./storeCreation", () => ({
  createStoreWithDefaultStorefront: mocks.createStore,
}));

import { getActiveStoreForUser } from "./_core/stores";

const storeA = {
  id: 10,
  ownerId: 5,
  name: "A",
  slug: "a",
  createdAt: new Date(),
};
const storeB = {
  id: 11,
  ownerId: 5,
  name: "B",
  slug: "b",
  createdAt: new Date(),
};

function mockStores(rows: unknown[]) {
  mocks.getDb.mockResolvedValue({
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: async () => rows,
        }),
      }),
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getActiveStoreForUser — no silent default store", () => {
  it("returns null and never creates a store when the owner has none", async () => {
    mockStores([]);
    const result = await getActiveStoreForUser(5, {
      headers: {},
    } as never);
    expect(result).toBeNull();
    expect(mocks.createStore).not.toHaveBeenCalled();
  });

  it("returns the owner's existing store without creating anything", async () => {
    mockStores([storeA, storeB]);
    const result = await getActiveStoreForUser(5, {
      headers: {},
    } as never);
    expect(result).toBe(storeA);
    expect(mocks.createStore).not.toHaveBeenCalled();
  });

  it("honors the active store cookie among the owner's stores", async () => {
    mockStores([storeA, storeB]);
    const result = await getActiveStoreForUser(5, {
      headers: { cookie: "active_store_id=11" },
    } as never);
    expect(result).toBe(storeB);
    expect(mocks.createStore).not.toHaveBeenCalled();
  });
});
