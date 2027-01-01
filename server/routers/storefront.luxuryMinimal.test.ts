import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import {
  DEFAULT_LUXURY_MINIMAL_CONFIG,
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

vi.mock("../storefrontPublishReadiness", () => ({
  assertStorefrontPublishReady: vi.fn(async () => {}),
}));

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
    storeId,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("storefront router — luxury-minimal registration, preservation & isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.drafts.clear();
    state.versions.clear();
    state.auditLogs.length = 0;
    invalidatePublicConfig();
  });

  it("exposes luxury-minimal alongside all five existing templates in templateDefaults", async () => {
    const owner = appRouter.createCaller(makeOwnerContext(180001));
    const defaults = await owner.storefront.templateDefaults();
    expect(Object.keys(defaults).sort()).toEqual([...STOREFRONT_TEMPLATE_KEYS].sort());
    expect(defaults["luxury-minimal"]).toBeTruthy();
    expect((defaults["luxury-minimal"] as StorefrontConfig).templateKey).toBe(
      "luxury-minimal"
    );
  });

  it("preserves custom settings when switching luxury-minimal -> showcase -> luxury-minimal and back to showcase", async () => {
    const storeId = 180001;
    const owner = appRouter.createCaller(makeOwnerContext(storeId));

    const customLuxury: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "hero"
          ? { ...s, settings: { ...s.settings, title: "عنوان مخصص للفاخر" } }
          : s
      ),
    };
    const customShowcase: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "announcement"
          ? {
              ...s,
              enabled: true,
              settings: { ...s.settings, text: "إعلان شو كيس المحفوظ" },
            }
          : s
      ),
    };

    // Save & publish custom showcase v1
    await owner.storefront.saveDraft({ config: customShowcase, expectedVersion: 0 });
    await owner.storefront.publish({ expectedDraftVersion: 1 });

    // Switch to luxury-minimal, customize & publish v2
    const switchToLuxury = await owner.storefront.enableTemplate({
      templateKey: "luxury-minimal",
    });
    expect(switchToLuxury.templateKey).toBe("luxury-minimal");
    await owner.storefront.saveDraft({
      config: customLuxury,
      expectedVersion: 2,
    });
    await owner.storefront.publish({ expectedDraftVersion: 3 });

    // Switch back to showcase -> restores custom showcase v1 announcement!
    await owner.storefront.enableTemplate({ templateKey: "showcase" });
    const restoredShowcase = await owner.storefront.publicConfig();
    expect(restoredShowcase?.templateKey).toBe("showcase");
    const ann = restoredShowcase?.config.sections.find(
      s => s.type === "announcement"
    );
    expect(ann?.enabled).toBe(true);
    expect(ann?.settings.text).toBe("إعلان شو كيس المحفوظ");

    // Switch back to luxury-minimal -> restores custom luxury hero title!
    await owner.storefront.enableTemplate({ templateKey: "luxury-minimal" });
    const restoredLuxury = await owner.storefront.publicConfig();
    expect(restoredLuxury?.templateKey).toBe("luxury-minimal");
    expect(
      restoredLuxury?.config.sections.find(s => s.type === "hero")?.settings.title
    ).toBe("عنوان مخصص للفاخر");
  });

  it("isolates luxury-minimal configs strictly per store", async () => {
    const ownerA = appRouter.createCaller(makeOwnerContext(180001, 10));
    const ownerB = appRouter.createCaller(makeOwnerContext(180002, 20));

    await ownerA.storefront.enableTemplate({ templateKey: "luxury-minimal" });
    await ownerB.storefront.enableTemplate({ templateKey: "showcase" });

    expect((await ownerA.storefront.publicConfig())?.templateKey).toBe(
      "luxury-minimal"
    );
    expect((await ownerB.storefront.publicConfig())?.templateKey).toBe(
      "showcase"
    );
  });

  it("never leaks historical snapshots across stores or across different template keys", async () => {
    const ownerA = appRouter.createCaller(makeOwnerContext(180001, 10));
    const ownerB = appRouter.createCaller(makeOwnerContext(180002, 20));

    // Store A customizes & publishes BOTH showcase and luxury-minimal
    const storeAShowcase: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "announcement"
          ? {
              ...s,
              enabled: true,
              settings: { ...s.settings, text: "إعلان خاص بالمتجر A" },
            }
          : s
      ),
    };
    const storeALuxury: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "hero"
          ? {
              ...s,
              settings: { ...s.settings, title: "عنوان فاخر خاص بالمتجر A" },
            }
          : s
      ),
    };
    await ownerA.storefront.saveDraft({ config: storeAShowcase, expectedVersion: 0 });
    await ownerA.storefront.publish({ expectedDraftVersion: 1 });
    await ownerA.storefront.enableTemplate({ templateKey: "luxury-minimal" });
    await ownerA.storefront.saveDraft({ config: storeALuxury, expectedVersion: 2 });
    await ownerA.storefront.publish({ expectedDraftVersion: 3 });

    // Store B has only published showcase with its own announcement
    const storeBShowcase: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "announcement"
          ? {
              ...s,
              enabled: true,
              settings: { ...s.settings, text: "إعلان خاص بالمتجر B" },
            }
          : s
      ),
    };
    await ownerB.storefront.saveDraft({ config: storeBShowcase, expectedVersion: 0 });
    await ownerB.storefront.publish({ expectedDraftVersion: 1 });

    // Store B starts editing luxury-minimal for the first time -> must get defaults, NEVER Store A's snapshot
    const storeBLuxuryEdit = await ownerB.storefront.startEditing({
      templateKey: "luxury-minimal",
    });
    expect(storeBLuxuryEdit.seededFrom).toBe("defaults");
    expect(
      (storeBLuxuryEdit.config as StorefrontConfig).sections.find(
        s => s.type === "hero"
      )?.settings.title
    ).toBe(
      DEFAULT_LUXURY_MINIMAL_CONFIG.sections.find(s => s.type === "hero")
        ?.settings.title
    );

    // Store B enables luxury-minimal with its own custom title, switches to showcase, and back
    const storeBLuxury: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "hero"
          ? {
              ...s,
              settings: { ...s.settings, title: "عنوان فاخر خاص بالمتجر B" },
            }
          : s
      ),
    };
    await ownerB.storefront.saveDraft({
      config: storeBLuxury,
      expectedVersion: storeBLuxuryEdit.version,
    });
    await ownerB.storefront.publish({
      expectedDraftVersion: storeBLuxuryEdit.version + 1,
    });
    await ownerB.storefront.enableTemplate({ templateKey: "showcase" });
    expect(
      (await ownerB.storefront.publicConfig())?.config.sections.find(
        s => s.type === "announcement"
      )?.settings.text
    ).toBe("إعلان خاص بالمتجر B");

    await ownerB.storefront.enableTemplate({ templateKey: "luxury-minimal" });
    expect(
      (await ownerB.storefront.publicConfig())?.config.sections.find(
        s => s.type === "hero"
      )?.settings.title
    ).toBe("عنوان فاخر خاص بالمتجر B");

    // Store A's own luxury-minimal & showcase snapshots stay completely untouched
    expect(
      (await ownerA.storefront.publicConfig())?.config.sections.find(
        s => s.type === "hero"
      )?.settings.title
    ).toBe("عنوان فاخر خاص بالمتجر A");

    // Switching Store A to modern (never published) must seed defaults, never luxury-minimal or showcase
    const storeAModern = await ownerA.storefront.startEditing({
      templateKey: "modern",
    });
    expect(storeAModern.seededFrom).toBe("defaults");
    expect((storeAModern.config as StorefrontConfig).templateKey).toBe("modern");
  });

  it("persists header.settings.showCart and header.settings.previewDemo across save, template switch, return, and tenant isolation", async () => {
    const ownerA = appRouter.createCaller(makeOwnerContext(180001, 10));
    const ownerB = appRouter.createCaller(makeOwnerContext(180002, 20));

    const luxuryCustom: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "header"
          ? {
              ...s,
              settings: { ...s.settings, showCart: false, previewDemo: false },
            }
          : s
      ),
    };
    const showcaseCustom: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "header"
          ? {
              ...s,
              settings: { ...s.settings, showCart: true },
            }
          : s
      ),
    };

    // Store A saves & publishes luxury-minimal with both toggles OFF
    await ownerA.storefront.saveDraft({ config: luxuryCustom, expectedVersion: 0 });
    await ownerA.storefront.publish({ expectedDraftVersion: 1 });

    // Store A switches to showcase with showCart: true and publishes
    await ownerA.storefront.enableTemplate({ templateKey: "showcase" });
    await ownerA.storefront.saveDraft({ config: showcaseCustom, expectedVersion: 2 });
    await ownerA.storefront.publish({ expectedDraftVersion: 3 });

    // Store A switches back to luxury-minimal -> both showCart:false and previewDemo:false survive!
    await ownerA.storefront.enableTemplate({ templateKey: "luxury-minimal" });
    const restoredLuxuryPublic = await ownerA.storefront.publicConfig();
    const luxuryHeader = restoredLuxuryPublic?.config.sections.find(
      s => s.type === "header"
    );
    expect(luxuryHeader?.settings.showCart).toBe(false);
    expect(luxuryHeader?.settings.previewDemo).toBe(false);

    const luxuryDraftSeed = await ownerA.storefront.startEditing({
      templateKey: "luxury-minimal",
    });
    const luxuryEditHeader = (
      luxuryDraftSeed.config as StorefrontConfig
    ).sections.find(s => s.type === "header");
    expect(luxuryEditHeader?.settings.showCart).toBe(false);
    expect(luxuryEditHeader?.settings.previewDemo).toBe(false);

    // Store A switches back to showcase -> showcase keeps its own showCart:true
    await ownerA.storefront.enableTemplate({ templateKey: "showcase" });
    const restoredShowcaseHeader = (
      await ownerA.storefront.publicConfig()
    )?.config.sections.find(s => s.type === "header");
    expect(restoredShowcaseHeader?.settings.showCart).toBe(true);
    expect(restoredShowcaseHeader?.settings.previewDemo).not.toBe(false);

    // Store B starts editing luxury-minimal -> clean defaults (no cross-store leak)
    const storeBSeed = await ownerB.storefront.startEditing({
      templateKey: "luxury-minimal",
    });
    expect(storeBSeed.seededFrom).toBe("defaults");
    const storeBHeader = (storeBSeed.config as StorefrontConfig).sections.find(
      s => s.type === "header"
    );
    expect(storeBHeader?.settings.showCart).toBe(true);
    expect(storeBHeader?.settings.previewDemo).not.toBe(false);
  });
});
