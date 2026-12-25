import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "../../drizzle/schema";

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-123456";
  return { getUserByOpenId: vi.fn() };
});

vi.mock("../db", () => ({
  getUserByOpenId: mocks.getUserByOpenId,
}));

import {
  createSessionToken,
  getUserFromRequest,
  getUserFromSessionToken,
  isSessionPasswordVersionValid,
  passwordVersionFor,
  verifySessionToken,
} from "./auth";

function userWithHash(passwordHash: string | null): User {
  return {
    id: 1,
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
  };
}

beforeEach(() => vi.clearAllMocks());

describe("session password version", () => {
  it("derives a short deterministic version that never exposes the hash", () => {
    const hash = "$2b$10$abcdefghijklmnopqrstuv";
    const version = passwordVersionFor(hash);
    expect(version).toBeTruthy();
    expect(version?.length).toBe(16);
    expect(version).toBe(passwordVersionFor(hash));
    expect(version).not.toBe(passwordVersionFor(`${hash}x`));
    expect(version).not.toContain("$2b$");
    expect(passwordVersionFor(null)).toBeNull();
    expect(passwordVersionFor("")).toBeNull();
  });

  it("embeds pwv in new password sessions and rejects mismatched hashes", async () => {
    const hashA = "$2b$10$old-hash-value";
    const hashB = "$2b$10$new-hash-value";
    const token = await createSessionToken(
      { openId: "email_owner", email: "owner@example.com", name: "Owner" },
      { passwordHash: hashA }
    );
    const session = await verifySessionToken(token);
    expect(session?.pwv).toBe(passwordVersionFor(hashA));
    expect(isSessionPasswordVersionValid(session?.pwv, hashA)).toBe(true);
    expect(isSessionPasswordVersionValid(session?.pwv, hashB)).toBe(false);

    const oldToken = await createSessionToken({
      openId: "email_owner",
      email: "owner@example.com",
      name: "Owner",
    });
    const oldSession = await verifySessionToken(oldToken);
    expect(oldSession?.pwv).toBeNull();
    expect(isSessionPasswordVersionValid(oldSession?.pwv, hashA)).toBe(false);
    expect(isSessionPasswordVersionValid(oldSession?.pwv, null)).toBe(true);
  });

  it("rejects a valid token once the stored password hash changes", async () => {
    const hashA = "$2b$10$old-hash-value";
    const hashB = "$2b$10$new-hash-value";
    const token = await createSessionToken(
      { openId: "email_owner", email: "owner@example.com", name: "Owner" },
      { passwordHash: hashA }
    );
    mocks.getUserByOpenId.mockResolvedValueOnce(userWithHash(hashA));
    await expect(getUserFromSessionToken(token)).resolves.toMatchObject({
      id: 1,
    });

    mocks.getUserByOpenId.mockResolvedValueOnce(userWithHash(hashB));
    await expect(getUserFromSessionToken(token)).resolves.toBeNull();
  });

  it("accepts legacy-payload tokens only for accounts without a password", async () => {
    const token = await createSessionToken({
      openId: "google_user",
      email: "google@example.com",
      name: "Google User",
    });
    mocks.getUserByOpenId.mockResolvedValueOnce(userWithHash(null));
    await expect(getUserFromSessionToken(token)).resolves.not.toBeNull();

    mocks.getUserByOpenId.mockResolvedValueOnce(userWithHash("$2b$10$hash"));
    await expect(getUserFromSessionToken(token)).resolves.toBeNull();
  });

  it("reads the session from cookie or Bearer header", async () => {
    const token = await createSessionToken(
      { openId: "email_owner", email: "owner@example.com", name: "Owner" },
      { passwordHash: "$2b$10$hash" }
    );
    mocks.getUserByOpenId.mockResolvedValue(userWithHash("$2b$10$hash"));
    await expect(
      getUserFromRequest({
        headers: { cookie: `session=${token}` },
      } as never)
    ).resolves.toMatchObject({ id: 1 });
    await expect(
      getUserFromRequest({
        headers: { authorization: `Bearer ${token}` },
      } as never)
    ).resolves.toMatchObject({ id: 1 });
  });
});
