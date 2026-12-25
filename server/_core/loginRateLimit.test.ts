import { beforeEach, describe, expect, it } from "vitest";
import { resetRateLimits } from "./rateLimit";
import {
  LOGIN_EMAIL_IP_LIMIT,
  LOGIN_IP_LIMIT,
  checkLoginRateLimit,
  loginClientIp,
  resetLoginRateLimit,
} from "./loginRateLimit";

beforeEach(() => resetRateLimits());

describe("loginRateLimit", () => {
  it("blocks after the per IP+email limit", () => {
    for (let i = 0; i < LOGIN_EMAIL_IP_LIMIT; i += 1) {
      expect(checkLoginRateLimit("1.2.3.4", "owner@example.com")).toBe(true);
    }
    expect(checkLoginRateLimit("1.2.3.4", "OWNER@example.com")).toBe(false);
    expect(checkLoginRateLimit("5.6.7.8", "owner@example.com")).toBe(true);
  });

  it("resets the counters after a successful login", () => {
    for (let i = 0; i < LOGIN_EMAIL_IP_LIMIT; i += 1) {
      checkLoginRateLimit("1.2.3.4", "owner@example.com");
    }
    expect(checkLoginRateLimit("1.2.3.4", "owner@example.com")).toBe(false);
    resetLoginRateLimit("1.2.3.4", "owner@example.com");
    expect(checkLoginRateLimit("1.2.3.4", "owner@example.com")).toBe(true);
  });

  it("caps attempts per IP across many emails", () => {
    for (let i = 0; i < LOGIN_IP_LIMIT; i += 1) {
      expect(checkLoginRateLimit("9.9.9.9", `user${i}@example.com`)).toBe(true);
    }
    expect(checkLoginRateLimit("9.9.9.9", "other@example.com")).toBe(false);
  });

  it("extracts a stable client IP without throwing on partial requests", () => {
    expect(loginClientIp({ ip: "10.0.0.1" })).toBe("10.0.0.1");
    expect(loginClientIp({ socket: { remoteAddress: "::1" } })).toBe("::1");
    expect(loginClientIp({})).toBe("unknown");
  });
});
