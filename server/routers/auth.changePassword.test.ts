import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import {
  createSessionToken,
  hashPassword,
  isSessionPasswordVersionValid,
  verifyPassword,
  verifySessionToken,
} from "../_core/auth";
import { resetRateLimits } from "../_core/rateLimit";

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-123456";
  return { getDb: vi.fn() };
});

vi.mock("../db", () => ({ getDb: mocks.getDb }));

import { appRouter } from "../routers";

let oldHash: string;
let newHashInput: string;

function context(overrides: { passwordHash?: string | null } = {}) {
  const setCookies: Array<{ name: string; value: string }> = [];
  const ctx = {
    user: {
      id: 12,
      openId: "email_owner",
      name: "Owner",
      email: "owner@example.com",
      loginMethod: "email",
      passwordHash:
        "passwordHash" in overrides ? overrides.passwordHash : oldHash,
      googleId: null,
      avatarUrl: null,
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} },
    res: {
      cookie: (name: string, value: string) => setCookies.push({ name, value }),
      clearCookie: vi.fn(),
    },
    store: null,
    storeId: null,
  } as unknown as TrpcContext;
  return { ctx, setCookies };
}

let lastUpdate: Record<string, unknown> | null;

beforeEach(async () => {
  resetRateLimits();
  vi.clearAllMocks();
  lastUpdate = null;
  oldHash = await hashPassword("old-password");
  newHashInput = "brand-new-password";
  mocks.getDb.mockResolvedValue({
    update: vi.fn(() => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          lastUpdate = values;
        },
      }),
    })),
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("auth.changePassword", () => {
  it("rejects a wrong current password without writing", async () => {
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.changePassword({
        currentPassword: "wrong-password",
        newPassword: newHashInput,
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(lastUpdate).toBeNull();
  });

  it("rejects a too-short new password via validation", async () => {
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.changePassword({
        currentPassword: "old-password",
        newPassword: "short",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(lastUpdate).toBeNull();
  });

  it("rejects a Google-only account without a password", async () => {
    const { ctx } = context({ passwordHash: null });
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.changePassword({
        currentPassword: "old-password",
        newPassword: newHashInput,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("updates the hash, reissues the session, and invalidates old sessions", async () => {
    const { ctx, setCookies } = context();
    const oldToken = await createSessionToken(
      { openId: "email_owner", email: "owner@example.com", name: "Owner" },
      { passwordHash: oldHash }
    );
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.changePassword({
        currentPassword: "old-password",
        newPassword: newHashInput,
      })
    ).resolves.toEqual({ success: true });

    expect(lastUpdate?.passwordHash).toBeTruthy();
    const storedNewHash = String(lastUpdate?.passwordHash);
    expect(storedNewHash).not.toBe(oldHash);
    await expect(
      verifyPassword(newHashInput, storedNewHash)
    ).resolves.toBe(true);

    const oldSession = await verifySessionToken(oldToken);
    expect(
      isSessionPasswordVersionValid(oldSession?.pwv, storedNewHash)
    ).toBe(false);

    expect(setCookies).toHaveLength(1);
    expect(setCookies[0]?.name).toBe("session");
    const newSession = await verifySessionToken(setCookies[0]?.value);
    expect(newSession?.pwv).toBeTruthy();
    expect(
      isSessionPasswordVersionValid(newSession?.pwv, storedNewHash)
    ).toBe(true);
  });
});
