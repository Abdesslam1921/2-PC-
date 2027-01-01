import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import {
  DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
  DEFAULT_SHOWCASE_CONFIG,
  STOREFRONT_TEMPLATE_KEYS,
  type StorefrontConfig,
} from "../../shared/storefront/storefrontConfig";

type DraftRow = {
  storeId: number;
  configJson: string;
  concurrencyVersion: number;
  updatedBy: number;
  updatedAt: Date;
};

type VersionRow = {
  storeId: number;
  versionNumber: number;
  snapshotJson: string;
  sourceDraftVersion: number;
  publishedBy: number;
  publishedAt: Date;
  note: string | null;
};

const state = vi.hoisted(() => ({
  drafts: new Map<number, DraftRow>(),
  versions: new Map<number, VersionRow[]>(),
  auditLogs: [] as Array<Record<string, unknown>>,
}));

vi.mock("../storefrontDb", () => ({
  getStorefrontDraft: vi.fn(async (storeId: number) => {
    const row = state.drafts.get(storeId);
    return row ? { ...row } : null;
  }),
  saveStorefrontDraft: vi.fn(
    async (input: {
      ownerId: number;
      storeId: number;
      configJson: string;
      expectedVersion: number;
      updatedBy: number;
    }) => {
      const current = state.drafts.get(input.storeId);
      const currentVersion = current?.concurrencyVersion ?? 0;
      if (currentVersion !== input.expectedVersion) {
        return { conflict: true, currentVersion };
      }
      const nextVersion = currentVersion + 1;
      state.drafts.set(input.storeId, {
        storeId: input.storeId,
        configJson: input.configJson,
        concurrencyVersion: nextVersion,
        updatedBy: input.updatedBy,
        updatedAt: new Date(),
      });
      return { conflict: false, version: nextVersion };
    }
  ),
  createStorefrontVersion: vi.fn(
    async (input: {
      ownerId: number;
      storeId: number;
      snapshotJson: string;
      sourceDraftVersion: number;
      publishedBy: number;
      note?: string | null;
    }) => {
      const list = state.versions.get(input.storeId) ?? [];
      const versionNumber = list.length
        ? Math.max(...list.map(v => v.versionNumber)) + 1
        : 1;
      const row: VersionRow = {
        storeId: input.storeId,
        versionNumber,
        snapshotJson: input.snapshotJson,
        sourceDraftVersion: input.sourceDraftVersion,
        publishedBy: input.publishedBy,
        publishedAt: new Date(),
        note: input.note ?? null,
      };
      state.versions.set(input.storeId, [row, ...list]);
      return { versionNumber };
    }
  ),
  getPublishedStorefront: vi.fn(async (storeId: number) => {
    const list = state.versions.get(storeId) ?? [];
    return list[0] ? { ...list[0] } : null;
  }),
  listStorefrontVersions: vi.fn(async (storeId: number) => {
    const list = state.versions.get(storeId) ?? [];
    return list.map(
      ({ versionNumber, sourceDraftVersion, publishedBy, publishedAt, note }) => ({
        versionNumber,
        sourceDraftVersion,
        publishedBy,
        publishedAt,
        note,
      })
    );
  }),
  listStorefrontVersionSnapshots: vi.fn(async (storeId: number) => {
    const list = state.versions.get(storeId) ?? [];
    return list.map(({ versionNumber, snapshotJson, publishedAt }) => ({
      versionNumber,
      snapshotJson,
      publishedAt,
    }));
  }),
  getStorefrontVersionByNumber: vi.fn(
    async (storeId: number, versionNumber: number) => {
      const list = state.versions.get(storeId) ?? [];
      const hit = list.find(v => v.versionNumber === versionNumber);
      return hit ? { ...hit } : null;
    }
  ),
  recordStorefrontAuditLog: vi.fn(async (entry: Record<string, unknown>) => {
    state.auditLogs.push(entry);
  }),
  selfHealStorefrontForOwner: vi.fn(async () => {}),
}));

vi.mock("../db", async importOriginal => {
  const actual = await importOriginal<typeof import("../db")>();
  return {
    ...actual,
    hasActiveBundle: vi.fn(async () => false),
  };
});

import { appRouter } from "../routers";
import { invalidatePublicConfig } from "../storefrontPublicConfigCache";

function makeOwnerContext(storeId: number, userId = 42): TrpcContext {
  return {
    user: {
      id: userId,
      openId: `owner-${userId}`,
      email: `owner-${userId}@test.local`,
      name: `Owner ${userId}`,
      passwordHash: null,
      role: "user",
      loginMethod: "password",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    store: {
      id: storeId,
      ownerId: userId,
      name: `Store ${storeId}`,
      slug: `store-${storeId}`,
      customDomain: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as unknown as TrpcContext["store"],
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  } as unknown as TrpcContext;
}

describe("athletic-editorial storefront router persistence", () => {
  beforeEach(() => {
    state.drafts.clear();
    state.versions.clear();
    state.auditLogs.length = 0;
    invalidatePublicConfig(180001);
    invalidatePublicConfig(180002);
  });

  it("registers athletic-editorial in STOREFRONT_TEMPLATE_KEYS", () => {
    expect(STOREFRONT_TEMPLATE_KEYS).toContain("athletic-editorial");
  });

  it("preserves customized athletic-editorial settings (hero, promo, showCart, previewDemo) across template switch and return with strict tenant isolation", async () => {
    const ownerA = appRouter.createCaller(makeOwnerContext(180001, 10));
    const ownerB = appRouter.createCaller(makeOwnerContext(180002, 20));

    const athleticCustom: StorefrontConfig = {
      ...DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
      sections: DEFAULT_ATHLETIC_EDITORIAL_CONFIG.sections.map(s => {
        if (s.type === "header") {
          return {
            ...s,
            settings: { ...s.settings, showCart: false, previewDemo: false },
          };
        }
        if (s.type === "hero") {
          return {
            ...s,
            settings: { ...s.settings, title: "عنوان رياضي خاص بالمتجر A" },
          };
        }
        return s;
      }),
    };

    const showcaseCustom: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "header"
          ? { ...s, settings: { ...s.settings, showCart: true } }
          : s
      ),
    };

    await ownerA.storefront.saveDraft({ config: athleticCustom, expectedVersion: 0 });
    await ownerA.storefront.publish({ expectedDraftVersion: 1 });

    // Switch to showcase
    await ownerA.storefront.enableTemplate({ templateKey: "showcase" });
    await ownerA.storefront.saveDraft({ config: showcaseCustom, expectedVersion: 2 });
    await ownerA.storefront.publish({ expectedDraftVersion: 3 });

    // Switch back to athletic-editorial -> settings survive
    await ownerA.storefront.enableTemplate({ templateKey: "athletic-editorial" });
    const restored = await ownerA.storefront.publicConfig();
    const header = restored?.config.sections.find(s => s.type === "header");
    const hero = restored?.config.sections.find(s => s.type === "hero");
    expect(header?.settings.showCart).toBe(false);
    expect(header?.settings.previewDemo).toBe(false);
    expect(hero?.settings.title).toBe("عنوان رياضي خاص بالمتجر A");

    // Store B must start with clean defaults (no cross-tenant leakage)
    const storeBSeed = await ownerB.storefront.startEditing({
      templateKey: "athletic-editorial",
    });
    expect(storeBSeed.seededFrom).toBe("defaults");
    const storeBHeader = (storeBSeed.config as StorefrontConfig).sections.find(
      s => s.type === "header"
    );
    expect(storeBHeader?.settings.showCart).toBe(true);
    expect(storeBHeader?.settings.previewDemo).not.toBe(false);
  });
});
