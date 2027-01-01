import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-123456";
  return { getDb: vi.fn() };
});

vi.mock("../db", () => ({
  getDb: mocks.getDb,
}));

import { adminProcedure, router } from "../_core/trpc";
import { appRouter } from "../routers";

function context() {
  const setCookies: Array<{ name: string; value: string }> = [];
  const ctx = {
    user: null,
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

function selectChain(rows: unknown[]) {
  return {
    from: () => ({
      where: () => ({
        limit: async () => rows,
      }),
    }),
  };
}

const existingUser = {
  id: 7,
  openId: "google_existing",
  name: "Existing Owner",
  email: "owner@example.com",
  loginMethod: "google",
  passwordHash: null,
  googleId: "g-1",
  avatarUrl: null,
  role: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test-jwt-secret-that-is-long-enough-123456");
});

describe("auth.register policy", () => {
  it("rejects public registration in production when the flag is unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_PUBLIC_REGISTRATION", "");
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.register({
        name: "New Owner",
        email: "new@example.com",
        password: "password123",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("refuses to attach a password to an existing OAuth account without email proof", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_PUBLIC_REGISTRATION", "true");
    const update = vi.fn();
    mocks.getDb.mockResolvedValue({
      select: vi.fn(() => selectChain([existingUser])),
      update,
      insert: vi.fn(),
    });
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.register({
        name: "Attacker",
        email: "OWNER@example.com",
        password: "password123",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects an existing password account with conflict", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const existingWithPassword = {
      ...existingUser,
      passwordHash: "hashed",
      loginMethod: "email",
    };
    const update = vi.fn();
    mocks.getDb.mockResolvedValue({
      select: vi.fn(() => selectChain([existingWithPassword])),
      update,
      insert: vi.fn(),
    });
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.register({
        name: "Someone",
        email: "owner@example.com",
        password: "password123",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(update).not.toHaveBeenCalled();
  });

  it("creates a brand new account when registration is open", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const createdUser = {
      ...existingUser,
      id: 42,
      openId: "email_new",
      email: "new@example.com",
      loginMethod: "email",
      passwordHash: "hash",
      googleId: null,
      role: "merchant",
      onboardingStatus: "not_started",
      currentStep: 1,
      preferredLocale: "ar",
      trialUsed: false,
    };
    const select = vi
      .fn()
      .mockImplementationOnce(() => selectChain([]))
      .mockImplementationOnce(() => selectChain([createdUser]));
    let insertedValues: Record<string, unknown> | null = null;
    const insert = vi.fn(() => ({
      values: vi.fn(async (values: Record<string, unknown>) => {
        insertedValues = values;
        return [{ insertId: 42 }];
      }),
    }));
    mocks.getDb.mockResolvedValue({ select, insert, update: vi.fn() });
    const { ctx, setCookies } = context();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.register({
      name: "New Owner",
      email: "new@example.com",
      password: "password123",
    });
    expect(insertedValues?.role).toBe("merchant");
    expect(result).toMatchObject({
      id: 42,
      email: "new@example.com",
      role: "merchant",
      onboardingStatus: "not_started",
      preferredLocale: "ar",
      onboarding_status: "not_started",
      preferred_locale: "ar",
    });
    expect(result).not.toHaveProperty("passwordHash");
    expect(setCookies).toHaveLength(1);
    expect(setCookies[0]?.name).toBe("session");
  });

  it("reports registration and Google flags to the login page", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_PUBLIC_REGISTRATION", "");
    vi.stubEnv("GOOGLE_LOGIN_ENABLED", "");
    const { ctx } = context();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.config()).resolves.toEqual({
      registrationEnabled: false,
      googleLoginEnabled: false,
    });

    vi.stubEnv("ALLOW_PUBLIC_REGISTRATION", "true");
    vi.stubEnv("GOOGLE_LOGIN_ENABLED", "true");
    vi.stubEnv("GOOGLE_OAUTH_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_OAUTH_CLIENT_SECRET", "secret");
    await expect(caller.auth.config()).resolves.toEqual({
      registrationEnabled: true,
      googleLoginEnabled: true,
    });
  });
});

describe("role transition (merchant / super_admin + legacy)", () => {
  const adminOnlyRouter = router({
    ping: adminProcedure.query(() => "ok" as const),
  });

  function callerWithRole(role: string) {
    const { ctx } = context();
    return adminOnlyRouter.createCaller({
      ...ctx,
      user: {
        ...existingUser,
        role,
      } as unknown as TrpcContext["user"],
    });
  }

  it("adminProcedure accepts super_admin and legacy admin", async () => {
    await expect(callerWithRole("super_admin").ping()).resolves.toBe("ok");
    await expect(callerWithRole("admin").ping()).resolves.toBe("ok");
  });

  it("adminProcedure rejects merchant and legacy user", async () => {
    await expect(callerWithRole("merchant").ping()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(callerWithRole("user").ping()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("auth.me exposes role, onboarding status and preferred locale", async () => {
    const { ctx } = context();
    const caller = appRouter.createCaller({
      ...ctx,
      user: {
        ...existingUser,
        role: "merchant",
        onboardingStatus: "in_progress",
        preferredLocale: "fr",
      } as unknown as TrpcContext["user"],
    });
    const me = await caller.auth.me();
    expect(me).toMatchObject({
      role: "merchant",
      onboardingStatus: "in_progress",
      preferredLocale: "fr",
      onboarding_status: "in_progress",
      preferred_locale: "fr",
    });
  });
});
