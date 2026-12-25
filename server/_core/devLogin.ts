import type { Express } from "express";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  createSessionToken,
} from "./auth";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";

/**
 * Local-only passwordless developer login.
 *
 * Fail-closed: enabled ONLY when NODE_ENV is exactly "development". Production,
 * staging, test runners and an unset NODE_ENV never register the route.
 */
export function isDevLoginEnabled(
  nodeEnv: string | undefined = process.env.NODE_ENV
): boolean {
  return nodeEnv === "development";
}

export function registerDevLoginRoute(app: Express): void {
  if (!isDevLoginEnabled()) return;

  app.get("/api/auth/dev-login", async (req, res) => {
    try {
      const openId = ENV.ownerOpenId || "dev_owner_001";
      await db.upsertUser({
        openId,
        name: "Dev Owner",
        email: "dev@localhost",
        loginMethod: "dev",
        lastSignedIn: new Date(),
      });
      const user = await db.getUserByOpenId(openId);
      if (!user) {
        res.status(500).json({ error: "Dev user not found" });
        return;
      }
      const token = await createSessionToken(
        { openId: user.openId, email: user.email, name: user.name },
        { passwordHash: user.passwordHash }
      );
      res.cookie(SESSION_COOKIE_NAME, token, {
        ...getSessionCookieOptions(req),
        maxAge: SESSION_MAX_AGE_MS,
      });
      res.redirect("/");
    } catch (error) {
      console.error("DEV LOGIN ERROR", error);
      res.status(500).json({ error: String(error) });
    }
  });
}
