import type { Request, Response } from "express";
import { syncAllStoresEcotrackStatuses } from "./ecotrackSync";
import { isAuthorizedCronRequest } from "./_core/cronAuth";

/**
 * Cron entrypoint for the automatic Ecotrack status polling (spec §5).
 * Called by the in-process scheduler and/or a local scheduler using CRON_SECRET.
 */
export async function handleForshipScheduledSync(req: Request, res: Response) {
  try {
    if (!isAuthorizedCronRequest(req)) {
      return res.status(403).json({ error: "cron-only" });
    }
    const summary = await syncAllStoresEcotrackStatuses();
    return res.json({ ok: true, ...summary, timestamp: new Date().toISOString() });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : "forship-sync-failed", timestamp: new Date().toISOString() });
  }
}
