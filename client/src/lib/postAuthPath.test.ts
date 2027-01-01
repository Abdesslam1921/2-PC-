import { describe, expect, it } from "vitest";
import { postAuthPath } from "./postAuthPath";

describe("postAuthPath", () => {
  it("routes merchants without completed onboarding to /stores/new", () => {
    expect(postAuthPath({ role: "merchant", onboardingStatus: "not_started" })).toBe("/stores/new");
    expect(postAuthPath({ role: "merchant", onboardingStatus: "in_progress" })).toBe("/stores/new");
    expect(postAuthPath({ role: "merchant" })).toBe("/stores/new");
    expect(postAuthPath({ role: "user", onboardingStatus: "not_started" })).toBe("/stores/new");
  });

  it("routes completed merchants and legacy users to /dashboard", () => {
    expect(postAuthPath({ role: "merchant", onboardingStatus: "completed" })).toBe("/dashboard");
    expect(postAuthPath({ role: "user", onboardingStatus: "completed" })).toBe("/dashboard");
  });

  it("routes super_admin and legacy admin to /dashboard", () => {
    expect(postAuthPath({ role: "super_admin", onboardingStatus: "not_started" })).toBe("/dashboard");
    expect(postAuthPath({ role: "admin" })).toBe("/dashboard");
  });

  it("accepts snake_case onboarding_status fallback", () => {
    expect(postAuthPath({ role: "merchant", onboarding_status: "completed" })).toBe("/dashboard");
  });
});
