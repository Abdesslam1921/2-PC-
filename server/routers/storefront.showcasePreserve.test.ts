/**
 * Real server-side preservation test for the `showcase` storefront config.
 *
 * Exercises the REAL `appRouter.createCaller(...)` procedures:
 *   storefront.saveDraft -> storefront.publish -> storefront.managed -> storefront.publicConfig
 * including Zod input validation, `validateStorefrontConfig`,
 * `validateStoredStorefrontConfig`, `ensureOffersSection`, JSON serialization
 * round-trip (`configJson` / `snapshotJson`), cache invalidation, and
 * `resolvePublicConfigForStore`.
 *
 * Persistence boundary: `../storefrontDb` is mocked with an in-memory adapter
 * storing raw serialized JSON strings, and `hasActiveBundle` in `../db` is
 * mocked. This test does NOT connect to a live MySQL database.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import {
  DEFAULT_SHOWCASE_CONFIG,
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
  activeBundle: false,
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
      const versionNumber = list.length ? Math.max(...list.map(v => v.versionNumber)) + 1 : 1;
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
    return list.map(({ versionNumber, sourceDraftVersion, publishedBy, publishedAt, note }) => ({
      versionNumber,
      sourceDraftVersion,
      publishedBy,
      publishedAt,
      note,
    }));
  }),
  listStorefrontVersionSnapshots: vi.fn(async (storeId: number) => {
    const list = state.versions.get(storeId) ?? [];
    return list.map(({ versionNumber, snapshotJson, publishedAt }) => ({
      versionNumber,
      snapshotJson,
      publishedAt,
    }));
  }),
  getStorefrontVersionByNumber: vi.fn(async (storeId: number, versionNumber: number) => {
    const list = state.versions.get(storeId) ?? [];
    const hit = list.find(v => v.versionNumber === versionNumber);
    return hit ? { ...hit } : null;
  }),
  recordStorefrontAuditLog: vi.fn(async (entry: Record<string, unknown>) => {
    state.auditLogs.push(entry);
  }),
  selfHealStorefrontForOwner: vi.fn(async () => {}),
}));

vi.mock("../db", async importOriginal => {
  const actual = await importOriginal<typeof import("../db")>();
  return {
    ...actual,
    hasActiveBundle: vi.fn(async () => state.activeBundle),
  };
});

vi.mock("../storefrontPublishReadiness", () => ({
  assertStorefrontPublishReady: vi.fn(async () => {}),
}));

import { appRouter } from "../routers";
import { invalidatePublicConfig } from "../storefrontPublicConfigCache";

function makeContext(storeId: number): TrpcContext {
  return {
    user: null,
    store: {
      id: storeId,
      ownerId: 42,
      name: "دار النخبة",
      slug: "dar-nukhba",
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

function makeOwnerContext(storeId: number, userId = 42): TrpcContext {
  return {
    ...makeContext(storeId),
    user: {
      id: userId,
      openId: "owner-open-id",
      name: "Owner",
      email: "owner@example.com",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as TrpcContext["user"],
  };
}

function buildCustomizedShowcaseConfig(): StorefrontConfig {
  const base = JSON.parse(JSON.stringify(DEFAULT_SHOWCASE_CONFIG)) as StorefrontConfig;
  const sections = base.sections.map(section => {
    if (section.type === "announcement") {
      return {
        ...section,
        enabled: true,
        settings: {
          ...section.settings,
          text: "مرحباً بكم في المتجر — الدفع عند الاستلام متاح",
          subtitle: "تصفح المنتجات المتوفرة الآن",
        },
      };
    }
    if (section.type === "hero") {
      return {
        ...section,
        items: [
          {
            id: "hero-custom-1",
            badge: "جديد",
            name: "تشكيلة مختارة للمتجر",
            text: "وصف الشريحة الأولى",
            imageUrl: "https://cdn.example.com/hero-1-desktop.webp",
            mobileImageUrl: "https://cdn.example.com/hero-1-mobile.webp",
            ctaLabel: "تسوّق الآن",
            ctaHref: "#showcase-featured",
          },
          {
            id: "hero-custom-2",
            badge: "مختارات",
            name: "أبرز المنتجات",
            text: "وصف الشريحة الثانية",
            imageUrl: "https://cdn.example.com/hero-2-desktop.webp",
            mobileImageUrl: "https://cdn.example.com/hero-2-mobile.webp",
            ctaLabel: "اكتشف المزيد",
            ctaHref: "#showcase-grid",
          },
        ],
      };
    }
    if (section.type === "categories") {
      return {
        ...section,
        items: [
          { id: "cat-decor", name: "ديكور منزلي", imageUrl: "https://cdn.example.com/cat-decor.webp" },
          { id: "cat-tech", name: "إلكترونيات", imageUrl: "https://cdn.example.com/cat-tech.webp" },
        ],
      };
    }
    if (section.type === "promo") {
      return {
        ...section,
        settings: {
          ...section.settings,
          imageUrl: "https://cdn.example.com/promo-custom.webp",
        },
      };
    }
    return section;
  });

  // Custom non-default order: move product_grid before promo
  const reordered = [...sections];
  const gridIdx = reordered.findIndex(s => s.type === "product_grid");
  const promoIdx = reordered.findIndex(s => s.type === "promo");
  const [gridSection] = reordered.splice(gridIdx, 1);
  reordered.splice(promoIdx, 0, gridSection);

  return {
    ...base,
    sections: reordered.map((section, order) => ({ ...section, order })),
  };
}

describe("storefront router real showcase preservation (in-memory DB mock)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.drafts.clear();
    state.versions.clear();
    state.auditLogs.length = 0;
    state.activeBundle = false;
    invalidatePublicConfig();
  });

  it("preserves 100% of showcase fields across saveDraft -> publish -> old-editor edit -> republish -> managed & publicConfig", async () => {
    const storeId = 99;
    const owner = appRouter.createCaller(makeOwnerContext(storeId));
    const anon = appRouter.createCaller(makeContext(storeId));

    const initialShowcase = buildCustomizedShowcaseConfig();
    const expectedOrder = [...initialShowcase.sections]
      .sort((a, b) => a.order - b.order)
      .map(s => s.id);
    const expectedHeroItems = initialShowcase.sections.find(s => s.type === "hero")!.items;
    const expectedCategoryItems = initialShowcase.sections.find(s => s.type === "categories")!.items;

    // Step 1: Quick-editor save & publish v1
    const saveV1 = await owner.storefront.saveDraft({
      config: initialShowcase,
      expectedVersion: 0,
    });
    expect(saveV1).toEqual({ conflict: false, version: 1 });

    const pubV1 = await owner.storefront.publish({
      expectedDraftVersion: saveV1.version!,
      note: "quick editor v1",
    });
    expect(pubV1.versionNumber).toBe(1);

    // Step 2: Old-editor (/store/editor) opens managed draft, updates theme primary + toggles newsletter, saves & publishes v2
    const managedV1 = await owner.storefront.managed();
    expect(managedV1.draft?.version).toBe(1);
    expect(managedV1.published?.versionNumber).toBe(1);
    expect(managedV1.published?.templateKey).toBe("showcase");

    const loaded = managedV1.draft!.config!;
    const oldEditorEdited: StorefrontConfig = {
      ...loaded,
      theme: {
        ...(loaded.theme ?? {}),
        colors: {
          ...((loaded.theme?.colors as Record<string, string> | undefined) ?? {}),
          "--sf-color-primary": "#114B44",
        },
      },
      sections: loaded.sections.map(s =>
        s.type === "newsletter" ? { ...s, enabled: true } : s
      ),
    };

    const saveV2 = await owner.storefront.saveDraft({
      config: oldEditorEdited,
      expectedVersion: managedV1.draft!.version,
    });
    expect(saveV2).toEqual({ conflict: false, version: 2 });

    const pubV2 = await owner.storefront.publish({
      expectedDraftVersion: saveV2.version!,
      note: "old editor edit v2",
    });
    expect(pubV2.versionNumber).toBe(2);

    // Step 3: Verify BOTH managed() and publicConfig() preserve every showcase field verbatim
    const managedV2 = await owner.storefront.managed();
    const publicV2 = await anon.storefront.publicConfig();

    expect(managedV2.draft?.version).toBe(2);
    expect(managedV2.published?.versionNumber).toBe(2);
    expect(publicV2?.fallback).toBe(false);
    expect(publicV2?.versionNumber).toBe(2);
    expect(publicV2?.templateKey).toBe("showcase");

    for (const cfg of [managedV2.draft!.config!, publicV2!.config]) {
      expect(cfg.templateKey).toBe("showcase");
      expect(cfg.theme?.colors?.["--sf-color-primary"]).toBe("#114B44");
      expect(cfg.sections.find(s => s.type === "newsletter")?.enabled).toBe(true);

      const announcement = cfg.sections.find(s => s.type === "announcement")!;
      expect(announcement.enabled).toBe(true);
      expect(announcement.settings.text).toBe("مرحباً بكم في المتجر — الدفع عند الاستلام متاح");
      expect(announcement.settings.subtitle).toBe("تصفح المنتجات المتوفرة الآن");

      const hero = cfg.sections.find(s => s.type === "hero")!;
      expect(hero.items).toEqual(expectedHeroItems);
      expect(hero.items?.[0].mobileImageUrl).toBe("https://cdn.example.com/hero-1-mobile.webp");
      expect(hero.items?.[0].ctaLabel).toBe("تسوّق الآن");
      expect(hero.items?.[0].ctaHref).toBe("#showcase-featured");
      expect(hero.items?.[0].badge).toBe("جديد");

      const categories = cfg.sections.find(s => s.type === "categories")!;
      expect(categories.items).toEqual(expectedCategoryItems);

      const promo = cfg.sections.find(s => s.type === "promo")!;
      expect(promo.settings.imageUrl).toBe("https://cdn.example.com/promo-custom.webp");

      const actualOrder = [...cfg.sections].sort((a, b) => a.order - b.order).map(s => s.id);
      expect(actualOrder).toEqual(expectedOrder);
    }
  });

  it("preserves all showcase fields even when publish runs ensureOffersSection (active bundle)", async () => {
    state.activeBundle = true;
    const storeId = 100;
    const owner = appRouter.createCaller(makeOwnerContext(storeId));
    const anon = appRouter.createCaller(makeContext(storeId));

    const initialShowcase = buildCustomizedShowcaseConfig();
    const expectedRelativeWithoutOffers = [...initialShowcase.sections]
      .sort((a, b) => a.order - b.order)
      .map(s => s.id)
      .filter(id => id !== "offers");

    const saved = await owner.storefront.saveDraft({
      config: initialShowcase,
      expectedVersion: 0,
    });
    const pub = await owner.storefront.publish({
      expectedDraftVersion: saved.version!,
    });
    expect(pub.versionNumber).toBe(1);

    const publicRes = await anon.storefront.publicConfig();
    expect(publicRes?.fallback).toBe(false);
    const cfg = publicRes!.config;

    const hero = cfg.sections.find(s => s.type === "hero")!;
    expect(hero.items).toEqual(initialShowcase.sections.find(s => s.type === "hero")!.items);
    expect(cfg.sections.find(s => s.type === "announcement")?.enabled).toBe(true);
    expect(cfg.sections.find(s => s.type === "categories")?.items).toEqual(
      initialShowcase.sections.find(s => s.type === "categories")!.items
    );
    expect(cfg.sections.find(s => s.type === "promo")?.settings.imageUrl).toBe(
      "https://cdn.example.com/promo-custom.webp"
    );

    const actualOrder = [...cfg.sections].sort((a, b) => a.order - b.order).map(s => s.id);
    expect(actualOrder.indexOf("product_grid")).toBeLessThan(actualOrder.indexOf("promo"));
    expect(actualOrder.filter(id => id !== "offers")).toEqual(expectedRelativeWithoutOffers);
  });
});
