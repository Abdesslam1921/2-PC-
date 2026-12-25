import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "../../drizzle/schema";
import { getUserByOpenId } from "../db";
import { ENV } from "./env";

export const SESSION_COOKIE_NAME = "session";
export const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;

const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export type SessionTokenPayload = {
  openId: string;
  email: string | null;
  name: string | null;
};

export type VerifiedSession = SessionTokenPayload & {
  pwv: string | null;
};

/**
 * Short, non-reversible session version derived from the stored password hash.
 * Rotating the password changes the hash, so every older JWT fails validation
 * without any database migration or session table.
 */
export function passwordVersionFor(
  passwordHash: string | null | undefined
): string | null {
  if (!passwordHash) return null;
  return createHash("sha256")
    .update(passwordHash)
    .digest("base64url")
    .slice(0, 16);
}

export function isSessionPasswordVersionValid(
  sessionPwv: string | null | undefined,
  passwordHash: string | null | undefined
): boolean {
  return (sessionPwv ?? null) === passwordVersionFor(passwordHash);
}

function getSecretKey(): Uint8Array {
  const secret = ENV.cookieSecret;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  payload: SessionTokenPayload,
  options: { passwordHash?: string | null } = {}
): Promise<string> {
  const issuedAt = Date.now();
  const expiresInSeconds = Math.floor((issuedAt + SESSION_MAX_AGE_MS) / 1000);
  const pwv = passwordVersionFor(options.passwordHash);

  return new SignJWT({
    openId: payload.openId,
    email: payload.email,
    name: payload.name,
    ...(pwv ? { pwv } : {}),
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(expiresInSeconds)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<VerifiedSession | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    const openId = payload.openId;
    if (typeof openId !== "string" || openId.length === 0) return null;

    return {
      openId,
      email: typeof payload.email === "string" ? payload.email : null,
      name: typeof payload.name === "string" ? payload.name : null,
      pwv: typeof payload.pwv === "string" ? payload.pwv : null,
    };
  } catch {
    return null;
  }
}

export function extractSessionToken(req: Request): string | null {
  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return null;
}

export async function getUserFromSessionToken(
  token: string | null | undefined
): Promise<User | null> {
  const session = await verifySessionToken(token);
  if (!session) return null;
  const user = await getUserByOpenId(session.openId);
  if (!user) return null;
  if (!isSessionPasswordVersionValid(session.pwv, user.passwordHash)) {
    return null;
  }
  return user;
}

export async function getUserFromRequest(req: Request): Promise<User | null> {
  return getUserFromSessionToken(extractSessionToken(req));
}

export async function getUserFromSessionCookie(
  req: Request
): Promise<User | null> {
  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  return getUserFromSessionToken(cookies[SESSION_COOKIE_NAME]);
}
