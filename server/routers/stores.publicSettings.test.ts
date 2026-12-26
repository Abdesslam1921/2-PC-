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
  name: "متجر الاختبار",
  slug: "store",
  language: "dz-ar",
  templateId: null,
  aiStyleConfig: JSON.stringify({ primaryColor: "#123456" }),
  storePublicSettings: JSON.stringify({
    contact: {
      phone: "0550000000",
      email: "old@example.com",
      address: "",
      rc: "",
      nif: "",
    },
    legal: { privacy: "قديم", terms: "", returns: "" },
  }),
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function context(overrides: { storeId?: number | null } = {}): TrpcContext {
  const store =
    overrides.storeId === null
      ? null
      : { ...storeRow, id: overrides.storeId ?? 7 };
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
    select: vi.fn(() => selectChain([{ id: 7 }])),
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

const input = {
  contact: {
    phone: "0661234567",
    email: "contact@example.com",
    address: "الجزائر",
    rc: "RC-7",
    nif: "NIF-7",
  },
  legal: {
    privacy: "خصوصية جديدة",
    terms: "شروط جديدة",
    returns: "إرجاع جديد",
  },
};

describe("stores public settings (contact + legal pages)", () => {
  it("returns the active store's parsed settings", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.stores.getPublicSettings();
    expect(result?.storeName).toBe("متجر الاختبار");
    expect(result?.contact.phone).toBe("0550000000");
    expect(result?.legal.privacy).toBe("قديم");
  });

  it("falls back to legacy aiStyleConfig when the dedicated column is empty", async () => {
    const legacyStore = {
      ...storeRow,
      storePublicSettings: null,
      aiStyleConfig: JSON.stringify({
        storePublicSettings: {
          contact: { phone: "0550999999", email: "", address: "", rc: "", nif: "" },
          legal: { privacy: "قديم من aiStyleConfig", terms: "", returns: "" },
        },
      }),
    };
    const caller = appRouter.createCaller({
      ...context(),
      store: legacyStore,
      storeId: legacyStore.id,
    });
    const result = await caller.stores.getPublicSettings();
    expect(result?.contact.phone).toBe("0550999999");
    expect(result?.legal.privacy).toBe("قديم من aiStyleConfig");
  });

  it("updates only the dedicated column and invalidates the public cache", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.stores.updatePublicSettings(input);
    expect(result.contact.rc).toBe("RC-7");
    expect(result.legal.returns).toBe("إرجاع جديد");
    expect(mocks.invalidatePublicConfig).toHaveBeenCalledWith(7);
    expect(lastUpdate?.aiStyleConfig).toBeUndefined();
    const saved = JSON.parse(String(lastUpdate?.storePublicSettings));
    expect(saved.contact.nif).toBe("NIF-7");
    expect(saved.legal.terms).toBe("شروط جديدة");
    expect(JSON.stringify(saved)).not.toContain("primaryColor");
  });

  it("enforces tenant ownership", async () => {
    mocks.getDb.mockResolvedValue({
      select: vi.fn(() => selectChain([])),
      update: vi.fn(),
    });
    const caller = appRouter.createCaller(context());
    await expect(
      caller.stores.updatePublicSettings(input)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.invalidatePublicConfig).not.toHaveBeenCalled();
  });

  it("rejects a missing / non-owned active store and invalid email", async () => {
    const noStore = appRouter.createCaller(context({ storeId: null }));
    await expect(noStore.stores.getPublicSettings()).resolves.toBeNull();
    await expect(
      noStore.stores.updatePublicSettings(input)
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const caller = appRouter.createCaller(context());
    await expect(
      caller.stores.updatePublicSettings({
        ...input,
        contact: { ...input.contact, email: "not-an-email" },
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });
});
