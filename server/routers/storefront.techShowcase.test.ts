import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import {
  DEFAULT_SHOWCASE_CONFIG,
  DEFAULT_TECH_SHOWCASE_CONFIG,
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
      name: "Owner",
      email: `owner-${userId}@example.com`,
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as TrpcContext["user"],
    store: {
      id: storeId,
      ownerId: userId,
      name: `Store ${storeId}`,
      slug: `store-${storeId}`,
      language: "dz-ar",
      templateId: null,
      aiStyleConfig: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as TrpcContext["store"],
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("storefront tech-showcase preservation & tenant isolation", () => {
  beforeEach(() => {
    state.drafts.clear();
    state.versions.clear();
    state.auditLogs = [];
    invalidatePublicConfig(101);
    invalidatePublicConfig(202);
  });

  it("registers tech-showcase and preserves Bento, hero slides, previewDemo, and showCart across template switch & return", async () => {
    expect(STOREFRONT_TEMPLATE_KEYS).toContain("tech-showcase");
    const ownerA = appRouter.createCaller(makeOwnerContext(101, 10));
    const ownerB = appRouter.createCaller(makeOwnerContext(202, 20));

    const customized: StorefrontConfig = {
      ...DEFAULT_TECH_SHOWCASE_CONFIG,
      sections: DEFAULT_TECH_SHOWCASE_CONFIG.sections.map(s => {
        if (s.type === "header") {
          return { ...s, settings: { ...s.settings, previewDemo: false, showCart: false } };
        }
        if (s.type === "benefits") {
          return {
            ...s,
            settings: { ...s.settings, title: "مزايا مخصصة" },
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

    await ownerA.storefront.saveDraft({ config: customized, expectedVersion: 0 });
    await ownerA.storefront.publish({ expectedDraftVersion: 1 });

    // Switch to showcase and publish
    await ownerA.storefront.enableTemplate({ templateKey: "showcase" });
    await ownerA.storefront.saveDraft({ config: showcaseCustom, expectedVersion: 2 });
    await ownerA.storefront.publish({ expectedDraftVersion: 3 });

    // Switch back to tech-showcase -> previously published custom settings preserved
    await ownerA.storefront.enableTemplate({ templateKey: "tech-showcase" });
    const restored = await ownerA.storefront.publicConfig();
    expect(restored?.templateKey).toBe("tech-showcase");
    const restoredHeader = restored?.config.sections.find(s => s.type === "header");
    const restoredBenefits = restored?.config.sections.find(s => s.type === "benefits");
    expect(restoredHeader?.settings.previewDemo).toBe(false);
    expect(restoredHeader?.settings.showCart).toBe(false);
    expect(restoredBenefits?.settings.title).toBe("مزايا مخصصة");

    // Store B must start with clean defaults (no cross-tenant leakage)
    const storeBSeed = await ownerB.storefront.startEditing({
      templateKey: "tech-showcase",
    });
    expect(storeBSeed.seededFrom).toBe("defaults");
    const storeBHeader = (storeBSeed.config as StorefrontConfig).sections.find(
      s => s.type === "header"
    );
    expect(storeBHeader?.settings.showCart).toBe(true);
    expect(storeBHeader?.settings.previewDemo).not.toBe(false);
  });

  it("enforces strict tenant isolation between stores", async () => {
    const storeA = appRouter.createCaller(makeOwnerContext(101, 1));
    const storeB = appRouter.createCaller(makeOwnerContext(202, 2));

    await storeA.storefront.enableTemplate({ templateKey: "tech-showcase" });
    await storeB.storefront.enableTemplate({ templateKey: "showcase" });

    const pubA = await storeA.storefront.publicConfig();
    const pubB = await storeB.storefront.publicConfig();
    expect(pubA?.templateKey).toBe("tech-showcase");
    expect(pubB?.templateKey).toBe("showcase");
  });
});
