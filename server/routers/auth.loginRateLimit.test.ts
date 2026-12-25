import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { resetRateLimits } from "../_core/rateLimit";
import { hashPassword } from "../_core/auth";

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-123456";
  return { getDb: vi.fn() };
});

vi.mock("../db", () => ({ getDb: mocks.getDb }));

import { appRouter } from "../routers";

const passwordHashPromise = hashPassword("correct-password");

function context(ip = "1.2.3.4") {
  return {
    user: null,
    req: { protocol: "https", headers: {}, ip },
    res: { cookie: vi.fn(), clearCookie: vi.fn() },
    store: null,
    storeId: null,
  } as unknown as TrpcContext;
}

function selectChain(rows: unknown[]) {
  return {
    from: () => ({
      where: () => ({ limit: async () => rows }),
    }),
  };
}

beforeEach(async () => {
  resetRateLimits();
  vi.clearAllMocks();
  const passwordHash = await passwordHashPromise;
  mocks.getDb.mockResolvedValue({
    select: vi.fn(() =>
      selectChain([
        {
          id: 5,
          openId: "email_owner",
          name: "Owner",
          email: "owner@example.com",
          loginMethod: "email",
          passwordHash,
          googleId: null,
          avatarUrl: null,
          role: "admin",
          createdAt: new Date(),
          updatedAt: new Date(),
          lastSignedIn: new Date(),
        },
      ])
    ),
    update: vi.fn(() => ({ set: () => ({ where: async () => undefined }) })),
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("auth.login rate limiting", () => {
  it("allows 10 failed attempts then returns TOO_MANY_REQUESTS", async () => {
    const caller = appRouter.createCaller(context());
    for (let i = 0; i < 10; i += 1) {
      await expect(
        caller.auth.login({
          email: "owner@example.com",
          password: "wrong-password",
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    }
    await expect(
      caller.auth.login({
        email: "owner@example.com",
        password: "wrong-password",
      })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("does not penalize a different client IP", async () => {
    const first = appRouter.createCaller(context("1.2.3.4"));
    for (let i = 0; i < 10; i += 1) {
      await expect(
        first.auth.login({
          email: "owner@example.com",
          password: "wrong-password",
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    }
    const other = appRouter.createCaller(context("5.6.7.8"));
    await expect(
      other.auth.login({
        email: "owner@example.com",
        password: "correct-password",
      })
    ).resolves.toMatchObject({ email: "owner@example.com" });
  });

  it("resets the counter after a successful login", async () => {
    const caller = appRouter.createCaller(context());
    for (let i = 0; i < 9; i += 1) {
      await expect(
        caller.auth.login({
          email: "owner@example.com",
          password: "wrong-password",
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    }
    await expect(
      caller.auth.login({
        email: "owner@example.com",
        password: "correct-password",
      })
    ).resolves.toMatchObject({ email: "owner@example.com" });
    await expect(
      caller.auth.login({
        email: "owner@example.com",
        password: "wrong-password",
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
