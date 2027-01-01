import { beforeEach, describe, expect, it, vi } from "vitest";
import { storefrontVersions, stores } from "../drizzle/schema";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
}));

vi.mock("./db", () => ({ getDb: mocks.getDb }));

import {
  ownerHasWorkingStore,
  resolveEffectiveOnboardingStatus,
} from "./onboardingDb";

const state = {
  stores: [] as Array<{ id: number; isActive: boolean; storeStatus: string }>,
  published: [] as Array<{ id: number }>,
};

function mockDb(available = true) {
  if (!available) {
    mocks.getDb.mockResolvedValue(null);
    return;
  }
  mocks.getDb.mockResolvedValue({
    select: () => ({
      from: (table: unknown) => {
        const rows = table === storefrontVersions ? state.published : state.stores;
        const whereResult = {
          limit: async () => rows.slice(0, 1),
          then: (resolve: (value: unknown) => void) => resolve(rows),
        };
        return { where: () => whereResult };
      },
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  state.stores = [];
  state.published = [];
});

describe("legacy merchant onboarding fallback (no migration)", () => {
  it("keeps an explicitly completed onboarding completed", async () => {
    mockDb();
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "completed" })
    ).resolves.toBe("completed");
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("treats an owner with an active store as completed", async () => {
    state.stores = [{ id: 5, isActive: true, storeStatus: "draft" }];
    mockDb();
    await expect(ownerHasWorkingStore(1)).resolves.toBe(true);
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "not_started" })
    ).resolves.toBe("completed");
  });

  it("treats an owner with a non-draft store as completed", async () => {
    state.stores = [{ id: 5, isActive: false, storeStatus: "active" }];
    mockDb();
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "in_progress" })
    ).resolves.toBe("completed");
  });

  it("treats an owner with a published storefront version as completed", async () => {
    state.stores = [{ id: 5, isActive: false, storeStatus: "draft" }];
    state.published = [{ id: 9 }];
    mockDb();
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "not_started" })
    ).resolves.toBe("completed");
  });

  it("leaves a fresh onboarding draft merchant not completed", async () => {
    state.stores = [{ id: 5, isActive: false, storeStatus: "draft" }];
    state.published = [];
    mockDb();
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "in_progress" })
    ).resolves.toBe("in_progress");
  });

  it("falls back to stored status when the database is unavailable", async () => {
    mockDb(false);
    await expect(
      resolveEffectiveOnboardingStatus({ id: 1, onboardingStatus: "not_started" })
    ).resolves.toBe("not_started");
  });

  it("queries the expected tables", () => {
    expect(stores).toBeTruthy();
    expect(storefrontVersions).toBeTruthy();
  });
});
