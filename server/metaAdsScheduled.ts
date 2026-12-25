import type { Request, Response } from "express";
import { and, eq, isNotNull } from "drizzle-orm";
import { metaAdAccounts } from "../drizzle/schema";
import { getDb } from "./db";
import { syncMetaAdAccount } from "./metaAdsSync";
import { isAuthorizedCronRequest } from "./_core/cronAuth";

export async function handleMetaAdsScheduledSync(req: Request, res: Response) {
  try {
    if (!isAuthorizedCronRequest(req)) {
      return res.status(403).json({ error: "cron-only" });
    }
    const taskUid = String(
      req.query.taskUid ??
        (req.body && typeof req.body === "object"
          ? (req.body as { taskUid?: unknown }).taskUid
          : "") ??
        ""
    ).trim();
    if (!taskUid) {
      return res.status(400).json({ error: "taskUid-required" });
    }
    const db = await getDb();
    if (!db) return res.status(503).json({ error: "database-unavailable" });
    const [account] = await db
      .select()
      .from(metaAdAccounts)
      .where(
        and(
          eq(metaAdAccounts.scheduleCronTaskUid, taskUid),
          isNotNull(metaAdAccounts.scheduleCronTaskUid)
        )
      )
      .limit(1);
    if (!account) return res.json({ ok: true, skipped: "orphan" });
    const dateStop = new Date().toISOString().slice(0, 10);
    const dateStart = new Date(Date.now() - 30 * 86400000)
      .toISOString()
      .slice(0, 10);
    const result = await syncMetaAdAccount(
      account.ownerId,
      account.id,
      dateStart,
      dateStop
    );
    await db
      .update(metaAdAccounts)
      .set({ status: "connected", lastSyncedAt: new Date(), lastError: null })
      .where(
        and(
          eq(metaAdAccounts.id, account.id),
          eq(metaAdAccounts.scheduleCronTaskUid, taskUid)
        )
      );
    return res.json({ ok: true, ...result });
  } catch (error) {
    return res
      .status(500)
      .json({
        error: error instanceof Error ? error.message : "meta-sync-failed",
        timestamp: new Date().toISOString(),
      });
  }
}
