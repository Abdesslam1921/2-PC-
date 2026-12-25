import { timingSafeEqual } from "node:crypto";
import type { Request } from "express";

/**
 * Local scheduler protection: /api/scheduled/* requires a shared secret via
 * `x-cron-secret` (or Authorization: Bearer <secret>). Fail-closed when the
 * secret is missing or shorter than 16 characters.
 */
export function isAuthorizedCronRequest(
  req: Pick<Request, "headers">,
  secret: string | undefined = process.env.CRON_SECRET
): boolean {
  const expected = (secret ?? "").trim();
  if (expected.length < 16) return false;
  let provided = req.headers["x-cron-secret"];
  if (Array.isArray(provided)) provided = provided[0];
  if (!provided) {
    const auth = req.headers.authorization;
    if (typeof auth === "string" && auth.startsWith("Bearer ")) {
      provided = auth.slice(7);
    }
  }
  if (typeof provided !== "string" || !provided) return false;
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}
