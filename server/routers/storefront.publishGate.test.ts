import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { DEFAULT_MODERN_CONFIG } from "../../shared/storefront/storefrontConfig";

const state = vi.hoisted(() => ({
  drafts: new Map<number, any>(),
  versions: [] as Array<Record<string, unknown>>,
  audits: [] as Array<Record<string, unknown>>,
  visibleProducts: 0,
  rollbackSource: null as null | {
    versionNumber: number;
    snapshotJson: string;
  },
}));

vi.mock("../storefrontDb", () => ({
  getStorefrontDraft: vi.fn(async (storeId: number) => {
    const row = state.drafts.get(storeId);
    return row ? { ...row } : null;
  }),
  saveStorefrontDraft: vi.fn(async () => ({ conflict: false, version: 1 })),
  createStorefrontVersion: vi.fn(
    async (input: Record<string, unknown>) => {
      const versionNumber = 4;
      state.versions.push({ ...input, versionNumber });
      return { versionNumber };
    }
  ),
  getPublishedStorefront: vi.fn(async () => null),
  listStorefrontVersions: vi.fn(async () => []),
  listStorefrontVersionSnapshots: vi.fn(async () => []),
  getStorefrontVersionByNumber: vi.fn(async () => state.rollbackSource),
  listStorefrontVersionsSafe: vi.fn(async () => []),
  recordStorefrontAuditLog: vi.fn(async (entry: Record<string, unknown>) => {
    state.audits.push(entry);
  }),
  selfHealStorefrontForOwner: vi.fn(async () => {}),
  ensureDraftStorefront: vi.fn(async () => ({
    created: false,
    storeId: 0,
    templateKey: "modern",
  })),
  ensureDefaultStorefront: vi.fn(async () => ({
    created: false,
    storeId: 0,
    versionNumber: null,
    draftCreated: false,
    note: null,
  })),
}));

vi.mock("../db", async importOriginal => {
  const actual = await importOriginal<typeof import("../db")>();
  const fakeDb = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () =>
            state.visibleProducts > 0 ? [{ id: 501 }] : [],
        }),
      }),
    }),
  };
  return {
    ...actual,
    getDb: vi.fn(async () => fakeDb),
    hasActiveBundle: vi.fn(async () => false),
  };
});

import { appRouter } from "../routers";
import { invalidatePublicConfig } from "../storefrontPublicConfigCache";

function storeRow(phone: string | null) {
  return {
    id: 7,
    ownerId: 42,
    name: "Store",
    slug: "store",
    language: "dz-ar",
    templateId: "modern",
    aiStyleConfig: null,
    storePublicSettings:
      phone == null
        ? null
        : JSON.stringify({
            contact: { phone, email: "", address: "", rc: "", nif: "" },
            legal: { privacy: "", terms: "", returns: "" },
          }),
    storeLocale: "ar",
    storeStatus: "draft",
    isActive: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function makeContext(opts: {
  phone?: string | null;
  role?: string;
  userId?: number;
} = {}): TrpcContext {
  const userId = opts.userId ?? 42;
  return {
    user: {
      id: userId,
      openId: `u-${userId}`,
      name: "User",
      email: `u${userId}@example.com`,
      role: opts.role ?? "merchant",
      onboardingStatus: "completed",
      preferredLocale: "ar",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as TrpcContext["user"],
    store: storeRow(opts.phone === undefined ? "0550123456" : opts.phone) as TrpcContext["store"],
    storeId: 7,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.drafts.clear();
  state.versions.length = 0;
  state.audits.length = 0;
  state.visibleProducts = 1;
  state.rollbackSource = null;
  invalidatePublicConfig();
  state.drafts.set(7, {
    storeId: 7,
    configJson: JSON.stringify(DEFAULT_MODERN_CONFIG),
    concurrencyVersion: 4,
    updatedBy: 42,
  });
});

describe("storefront publish readiness gate", () => {
  it("rejects publish without a store phone and writes nothing", async () => {
    const caller = appRouter.createCaller(makeContext({ phone: "" }));
    await expect(
      caller.storefront.publish({ expectedDraftVersion: 4 })
    ).rejects.toThrow(/هاتف/);
    expect(state.versions).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
  });

  it("rejects publish without a selected template", async () => {
    state.drafts.set(7, {
      storeId: 7,
      configJson: JSON.stringify({ sections: [] }),
      concurrencyVersion: 4,
      updatedBy: 42,
    });
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.storefront.publish({ expectedDraftVersion: 4 })
    ).rejects.toThrow(/قالب/);
    expect(state.versions).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
  });

  it("rejects publish without a real visible product", async () => {
    state.visibleProducts = 0;
    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.storefront.publish({ expectedDraftVersion: 4 })
    ).rejects.toThrow(/منتج/);
    expect(state.versions).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
  });

  it("publishes when phone, template and a real visible product exist", async () => {
    state.visibleProducts = 1;
    const caller = appRouter.createCaller(makeContext({ phone: "0661234567" }));
    const result = await caller.storefront.publish({
      expectedDraftVersion: 4,
      note: "go live",
    });
    expect(result.versionNumber).toBe(4);
    expect(state.versions).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0]).toMatchObject({ action: "publish" });
  });

  it("allows super_admin and legacy admin override, blocks merchant override", async () => {
    const superAdmin = appRouter.createCaller(
      makeContext({ role: "super_admin", userId: 999 })
    );
    await expect(
      superAdmin.storefront.publish({ expectedDraftVersion: 4 })
    ).resolves.toMatchObject({ versionNumber: 4 });

    state.versions.length = 0;
    const legacyAdmin = appRouter.createCaller(
      makeContext({ role: "admin", userId: 998 })
    );
    await expect(
      legacyAdmin.storefront.publish({ expectedDraftVersion: 4 })
    ).resolves.toMatchObject({ versionNumber: 4 });

    state.versions.length = 0;
    const merchant = appRouter.createCaller(
      makeContext({ role: "merchant", userId: 997 })
    );
    await expect(
      merchant.storefront.publish({ expectedDraftVersion: 4 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(state.versions).toHaveLength(0);
  });

  it("rejects rollback without phone, valid template or visible product and changes nothing", async () => {
    state.rollbackSource = {
      versionNumber: 2,
      snapshotJson: JSON.stringify(DEFAULT_MODERN_CONFIG),
    };
    const noPhone = appRouter.createCaller(makeContext({ phone: "" }));
    await expect(
      noPhone.storefront.rollback({ versionNumber: 2 })
    ).rejects.toThrow(/هاتف/);

    const validPhone = appRouter.createCaller(makeContext());
    state.visibleProducts = 0;
    await expect(
      validPhone.storefront.rollback({ versionNumber: 2 })
    ).rejects.toThrow(/منتج/);

    state.rollbackSource = {
      versionNumber: 2,
      snapshotJson: JSON.stringify({ sections: [] }),
    };
    state.visibleProducts = 1;
    await expect(
      validPhone.storefront.rollback({ versionNumber: 2 })
    ).rejects.toThrow(/قالب/);

    expect(state.versions).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
    expect(state.drafts.get(7)?.concurrencyVersion).toBe(4);
  });

  it("rolls back successfully when phone, template and visible product are present", async () => {
    state.rollbackSource = {
      versionNumber: 2,
      snapshotJson: JSON.stringify(DEFAULT_MODERN_CONFIG),
    };
    state.visibleProducts = 1;
    const caller = appRouter.createCaller(makeContext({ phone: "0550123456" }));
    const result = await caller.storefront.rollback({ versionNumber: 2 });
    expect(result.versionNumber).toBe(4);
    expect(state.versions).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0]).toMatchObject({
      action: "rollback",
      fromVersion: 2,
      toVersion: 4,
    });
  });
});
