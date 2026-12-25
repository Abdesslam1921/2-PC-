import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthorizedCronRequest } from "./cronAuth";

afterEach(() => vi.unstubAllEnvs());

describe("local cron auth", () => {
  const secret = "cron-secret-long-enough-1234";

  it("fails closed when CRON_SECRET is missing or too short", () => {
    expect(
      isAuthorizedCronRequest({ headers: { "x-cron-secret": secret } }, undefined)
    ).toBe(false);
    expect(
      isAuthorizedCronRequest({ headers: { "x-cron-secret": secret } }, "short")
    ).toBe(false);
  });

  it("accepts the shared secret via header or Bearer token", () => {
    expect(
      isAuthorizedCronRequest({ headers: { "x-cron-secret": secret } }, secret)
    ).toBe(true);
    expect(
      isAuthorizedCronRequest(
        { headers: { authorization: `Bearer ${secret}` } },
        secret
      )
    ).toBe(true);
    expect(
      isAuthorizedCronRequest({ headers: { "x-cron-secret": "wrong-secret-123456" } }, secret)
    ).toBe(false);
    expect(isAuthorizedCronRequest({ headers: {} }, secret)).toBe(false);
  });
});
