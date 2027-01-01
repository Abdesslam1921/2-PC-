import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { DEFAULT_BOLD_CONFIG, DEFAULT_MODERN_CONFIG } from "../shared/storefront/storefrontConfig";

const state = vi.hoisted(() => ({
  users: new Map<number, any>(),
  stores: new Map<number, any>(),
  drafts: new Map<number, any>(),
  publishedCalls: [] as unknown[][],
  createCalls: [] as Array<Record<string, unknown>>,
  saveDraftCalls: [] as Array<Record<string, unknown>>,
  nextStoreId: 100,
  nextDraftVersion: 1,
}));

vi.mock("./onboardingDb", () => ({
  getOnboardingUser: vi.fn(async (userId: number) => {
    const user = state.users.get(userId);
    return user ? { ...user } : null;
  }),
  getOnboardingDraftStore: vi.fn(async (ownerId: number) => {
    const drafts = [...state.stores.values()]
      .filter(store => store.ownerId === ownerId && store.storeStatus === "draft")
      .sort(
        (a, b) => Number(a.createdAt?.getTime?.() ?? 0) - Number(b.createdAt?.getTime?.() ?? 0)
      );
    return drafts[0] ? { ...drafts[0] } : null;
  }),
  resolveEffectiveOnboardingStatus: vi.fn(
    async (user: { onboardingStatus: string }) => user.onboardingStatus
  ),
  updateOnboardingUser: vi.fn(
    async (userId: number, patch: Record<string, unknown>) => {
      const user = state.users.get(userId);
      if (user) Object.assign(user, patch);
    }
  ),
  updateOnboardingStore: vi.fn(
    async (storeId: number, ownerId: number, patch: Record<string, unknown>) => {
      const store = state.stores.get(storeId);
      if (store && store.ownerId === ownerId) Object.assign(store, patch);
    }
  ),
}));

vi.mock("./storeSlug", async importOriginal => {
  const actual = await importOriginal<typeof import("./storeSlug")>();
  return {
    ...actual,
    findStoreSlugConflict: vi.fn(
      async (slug: string, excludeStoreId?: number | null) => {
        for (const store of state.stores.values()) {
          if (store.slug === slug && store.id !== excludeStoreId) {
            return { id: store.id };
          }
        }
        return null;
      }
    ),
  };
});

vi.mock("./storeCreation", () => ({
  createStoreWithDefaultStorefront: vi.fn(
    async (input: Record<string, any>) => {
      state.createCalls.push(input);
      const id = state.nextStoreId++;
      const store = {
        id,
        ownerId: input.ownerId,
        name: input.name,
        slug: input.slug,
        language: input.language ?? "dz-ar",
        templateId: input.templateId ?? null,
        aiStyleConfig: null,
        storeLocale: input.storeLocale ?? "ar",
        storeStatus: input.storeStatus ?? "draft",
        isActive: input.isActive ?? false,
        storePublicSettings: null,
        createdAt: new Date(Date.now() + id),
        updatedAt: new Date(),
      };
      state.stores.set(id, store);
      state.drafts.set(id, {
        storeId: id,
        configJson: JSON.stringify(DEFAULT_MODERN_CONFIG),
        concurrencyVersion: state.nextDraftVersion++,
        updatedBy: input.ownerId,
      });
      return { ...store };
    }
  ),
}));

vi.mock("./storefrontDb", () => ({
  getStorefrontDraft: vi.fn(async (storeId: number) => {
    const draft = state.drafts.get(storeId);
    return draft ? { ...draft } : null;
  }),
  saveStorefrontDraft: vi.fn(
    async (input: {
      storeId: number;
      configJson: string;
      expectedVersion: number;
      updatedBy: number;
    }) => {
      state.saveDraftCalls.push(input);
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
      });
      return { conflict: false, version: nextVersion };
    }
  ),
  createStorefrontVersion: vi.fn(async (...args: unknown[]) => {
    state.publishedCalls.push(args);
    return { versionNumber: 99 };
  }),
  getPublishedStorefront: vi.fn(async () => null),
  listStorefrontVersions: vi.fn(async () => []),
  listStorefrontVersionSnapshots: vi.fn(async () => []),
  getStorefrontVersionByNumber: vi.fn(async () => null),
  recordStorefrontAuditLog: vi.fn(async () => {}),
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

vi.mock("./storefrontPublishReadiness", () => ({
  assertStorefrontPublishReady: vi.fn(async () => {}),
}));

import { appRouter } from "./routers";

function addUser(
  id: number,
  overrides: Record<string, unknown> = {}
) {
  const user = {
    id,
    openId: `u-${id}`,
    name: `User ${id}`,
    email: `u${id}@example.com`,
    loginMethod: "email",
    passwordHash: "hash",
    googleId: null,
    avatarUrl: null,
    role: "merchant",
    preferredLocale: "ar",
    onboardingStatus: "not_started",
    currentStep: 1,
    phone: null,
    activityCode: null,
    selectedPlanCode: null,
    trialUsed: false,
    trialUsedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  state.users.set(id, user);
  return user;
}

function addStore(ownerId: number, overrides: Record<string, unknown> = {}) {
  const id = state.nextStoreId++;
  const store = {
    id,
    ownerId,
    name: "Other Store",
    slug: `other-${id}`,
    language: "dz-ar",
    templateId: "modern",
    aiStyleConfig: null,
    storeLocale: "ar",
    storeStatus: "draft",
    isActive: false,
    storePublicSettings: null,
    createdAt: new Date(Date.now() + id),
    updatedAt: new Date(),
    ...overrides,
  };
  state.stores.set(id, store);
  return store;
}

function callerFor(userId: number | null) {
  const user = userId == null ? null : state.users.get(userId);
  const ctx = {
    user: user ? { ...user } : null,
    store: null,
    storeId: null,
    req: { headers: {} },
    res: { cookie: vi.fn(), clearCookie: vi.fn() },
  } as unknown as TrpcContext;
  return appRouter.createCaller(ctx);
}

async function completeSteps(
  caller: ReturnType<typeof callerFor>,
  opts: {
    name?: string;
    slug?: string;
    storeLocale?: "ar" | "en" | "fr";
    phone?: string;
    activityCode?: string | null;
    templateId?: string;
    plan?: string;
  } = {}
) {
  await caller.onboarding.saveStep({
    step: 1,
    name: opts.name ?? "Store One",
    slug: opts.slug ?? "store-one",
    storeLocale: opts.storeLocale ?? "ar",
  });
  await caller.onboarding.saveStep({
    step: 2,
    phone: opts.phone ?? "0550123456",
    activityCode: opts.activityCode,
  });
  await caller.onboarding.saveStep({
    step: 3,
    templateId: opts.templateId ?? "bold",
  });
  await caller.onboarding.saveStep({
    step: 4,
    selectedPlanCode: opts.plan ?? "18k",
  });
}

beforeEach(() => {
  state.users.clear();
  state.stores.clear();
  state.drafts.clear();
  state.publishedCalls.length = 0;
  state.createCalls.length = 0;
  state.saveDraftCalls.length = 0;
  state.nextStoreId = 100;
  state.nextDraftVersion = 1;
  vi.clearAllMocks();
});

describe("onboarding API", () => {
  it("requires authentication", async () => {
    const caller = callerFor(null);
    await expect(caller.onboarding.getState()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("returns a new merchant's initial state", async () => {
    addUser(1);
    const caller = callerFor(1);
    const stateView = await caller.onboarding.getState();
    expect(stateView).toEqual({
      onboardingStatus: "not_started",
      currentStep: 1,
      phone: null,
      activityCode: null,
      selectedPlanCode: null,
      preferredLocale: "ar",
      storeLocale: null,
      draftStore: null,
    });
  });

  it("saves step 1 into a draft store and allows resuming progress", async () => {
    addUser(1);
    const caller = callerFor(1);

    const afterStep1 = await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "my-store",
      storeLocale: "fr",
    });
    expect(afterStep1).toMatchObject({
      onboardingStatus: "in_progress",
      currentStep: 1,
      storeLocale: "fr",
      draftStore: {
        name: "My Store",
        slug: "my-store",
        storeStatus: "draft",
        storeLocale: "fr",
      },
    });
    expect(state.createCalls).toHaveLength(1);
    expect(state.createCalls[0]).toMatchObject({
      storeStatus: "draft",
      isActive: false,
      bootstrap: "draft",
      storeLocale: "fr",
    });
    expect(state.publishedCalls).toHaveLength(0);

    const resumed = await caller.onboarding.getState();
    expect(resumed.currentStep).toBe(1);
    expect(resumed.draftStore?.slug).toBe("my-store");
  });

  it("rejects a taken slug and reuses the draft store on repeat step 1", async () => {
    addUser(1);
    addUser(2);
    addStore(2, { slug: "taken-slug", name: "Taken" });
    const caller = callerFor(1);

    await expect(
      caller.onboarding.saveStep({
        step: 1,
        name: "My Store",
        slug: "taken-slug",
        storeLocale: "ar",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(state.createCalls).toHaveLength(0);

    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "free-slug",
      storeLocale: "ar",
    });
    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store Renamed",
      slug: "free-slug-2",
      storeLocale: "en",
    });
    expect(state.createCalls).toHaveLength(1);
    expect(state.stores.size).toBe(2);
    const draft = [...state.stores.values()].find(
      store => store.ownerId === 1
    );
    expect(draft).toMatchObject({
      name: "My Store Renamed",
      slug: "free-slug-2",
      storeLocale: "en",
      storeStatus: "draft",
    });
  });

  it("requires phone on step 2 and keeps activity_code optional/nullable", async () => {
    addUser(1);
    const caller = callerFor(1);
    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "my-store",
      storeLocale: "ar",
    });

    await expect(
      caller.onboarding.saveStep({ step: 2, phone: "   " })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const noActivity = await caller.onboarding.saveStep({
      step: 2,
      phone: "0661234567",
    });
    expect(noActivity).toMatchObject({
      phone: "0661234567",
      activityCode: null,
      currentStep: 2,
      onboardingStatus: "in_progress",
    });

    await expect(
      caller.onboarding.saveStep({
        step: 2,
        phone: "0661234567",
        activityCode: "Fashion",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const withActivity = await caller.onboarding.saveStep({
      step: 2,
      phone: "0661234567",
      activityCode: "fashion_store",
    });
    expect(withActivity.activityCode).toBe("fashion_store");

    const cleared = await caller.onboarding.saveStep({
      step: 2,
      phone: "0661234567",
      activityCode: null,
    });
    expect(cleared.activityCode).toBeNull();
  });

  it("validates template on step 3 and saves it into the draft without publishing", async () => {
    addUser(1);
    const caller = callerFor(1);
    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "my-store",
      storeLocale: "ar",
    });

    await expect(
      caller.onboarding.saveStep({ step: 3 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller.onboarding.saveStep({ step: 3, templateId: "unknown-template" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const saved = await caller.onboarding.saveStep({
      step: 3,
      templateId: "bold",
    });
    expect(saved.currentStep).toBe(3);
    expect(saved.draftStore?.templateId).toBe("bold");
    const draft = [...state.stores.values()].find(s => s.ownerId === 1)!;
    expect(draft.templateId).toBe("bold");
    const draftConfig = state.drafts.get(draft.id)!;
    expect(JSON.parse(draftConfig.configJson).templateKey).toBe("bold");
    expect(state.publishedCalls).toHaveLength(0);
  });

  it("rejects unknown plan code and saves an approved one on step 4", async () => {
    addUser(1);
    const caller = callerFor(1);
    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "my-store",
      storeLocale: "ar",
    });

    await expect(
      caller.onboarding.saveStep({ step: 4, selectedPlanCode: "gold-deluxe" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller.onboarding.saveStep({ step: 4 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const saved = await caller.onboarding.saveStep({
      step: 4,
      selectedPlanCode: "21k",
    });
    expect(saved.selectedPlanCode).toBe("21k");
    expect(saved.currentStep).toBe(4);
  });

  it("complete creates one draft store only, syncs phone/template and stays idempotent", async () => {
    addUser(1);
    const caller = callerFor(1);
    await completeSteps(caller, {
      name: "Store One",
      slug: "store-one",
      phone: "0550112233",
      activityCode: "beauty",
      templateId: "bold",
      plan: "18k",
    });

    const completed = await caller.onboarding.complete();
    expect(completed).toMatchObject({
      onboardingStatus: "completed",
      currentStep: 4,
      phone: "0550112233",
      activityCode: "beauty",
      selectedPlanCode: "18k",
      storeLocale: "ar",
    });
    expect(completed.draftStore?.storeStatus).toBe("draft");
    expect(state.createCalls).toHaveLength(1);
    expect(state.publishedCalls).toHaveLength(0);

    const store = [...state.stores.values()].find(s => s.ownerId === 1)!;
    expect(store.storeStatus).toBe("draft");
    expect(store.templateId).toBe("bold");
    expect(store.isActive).toBe(false);
    expect(JSON.parse(store.storePublicSettings).contact.phone).toBe(
      "0550112233"
    );
    expect(JSON.parse(state.drafts.get(store.id)!.configJson).templateKey).toBe(
      "bold"
    );

    const saveCallsBefore = state.saveDraftCalls.length;
    const again = await caller.onboarding.complete();
    expect(again.onboardingStatus).toBe("completed");
    expect(state.stores.size).toBe(1);
    expect(state.createCalls).toHaveLength(1);
    expect(state.saveDraftCalls.length).toBe(saveCallsBefore);
    expect(state.publishedCalls).toHaveLength(0);
  });

  it("complete rejects missing phone, template or plan without publishing", async () => {
    addUser(1, { phone: null, selectedPlanCode: null });
    const caller = callerFor(1);
    await caller.onboarding.saveStep({
      step: 1,
      name: "My Store",
      slug: "my-store",
      storeLocale: "ar",
    });
    await expect(caller.onboarding.complete()).rejects.toThrow(/الهاتف/);

    await caller.onboarding.saveStep({ step: 2, phone: "0550000000" });
    await expect(caller.onboarding.complete()).rejects.toThrow(/قالب/);

    await caller.onboarding.saveStep({ step: 3, templateId: "minimal" });
    await expect(caller.onboarding.complete()).rejects.toThrow(/خطة/);

    expect(state.publishedCalls).toHaveLength(0);
    expect(state.users.get(1)!.onboardingStatus).toBe("in_progress");
  });

  it("rejects complete without an onboarding draft", async () => {
    addUser(1, { onboardingStatus: "in_progress" });
    const caller = callerFor(1);
    await expect(caller.onboarding.complete()).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(state.createCalls).toHaveLength(0);
  });

  it("isolates merchants: another merchant cannot see or complete someone else's onboarding", async () => {
    addUser(1);
    addUser(2);
    const callerA = callerFor(1);
    const callerB = callerFor(2);

    await completeSteps(callerA, {
      name: "Store A",
      slug: "store-a",
      templateId: "modern",
      plan: "free",
    });
    await callerA.onboarding.complete();

    const bState = await callerB.onboarding.getState();
    expect(bState.draftStore).toBeNull();
    expect(bState.onboardingStatus).toBe("not_started");

    await expect(callerB.onboarding.complete()).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      callerB.onboarding.saveStep({
        step: 1,
        name: "Store B",
        slug: "store-a",
        storeLocale: "ar",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const storeA = [...state.stores.values()].find(s => s.ownerId === 1)!;
    expect(storeA.name).toBe("Store A");
    expect(storeA.storeStatus).toBe("draft");
    expect(state.users.get(1)!.onboardingStatus).toBe("completed");
    expect(state.users.get(2)!.onboardingStatus).toBe("not_started");
    expect(
      JSON.parse(state.drafts.get(storeA.id)!.configJson).templateKey
    ).toBe("modern");
    expect(DEFAULT_BOLD_CONFIG.templateKey).toBe("bold");
  });
});
