import { describe, expect, it } from "vitest";
import {
  googleCredentialsConfigured,
  isGoogleLoginAvailable,
  isGoogleLoginEnabled,
  isPublicRegistrationEnabled,
  parseBooleanFlag,
} from "./authPolicy";

describe("authPolicy", () => {
  it("parses only unambiguous boolean flags", () => {
    expect(parseBooleanFlag("true")).toBe(true);
    expect(parseBooleanFlag("1")).toBe(true);
    expect(parseBooleanFlag(" YES ")).toBe(true);
    expect(parseBooleanFlag("false")).toBe(false);
    expect(parseBooleanFlag("0")).toBe(false);
    expect(parseBooleanFlag("off")).toBe(false);
    expect(parseBooleanFlag("maybe")).toBeNull();
    expect(parseBooleanFlag(undefined)).toBeNull();
    expect(parseBooleanFlag("")).toBeNull();
  });

  it("closes public registration by default in production only", () => {
    expect(isPublicRegistrationEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isPublicRegistrationEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isPublicRegistrationEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(isPublicRegistrationEnabled({})).toBe(true);
  });

  it("honours explicit registration overrides in both directions", () => {
    expect(
      isPublicRegistrationEnabled({
        NODE_ENV: "production",
        ALLOW_PUBLIC_REGISTRATION: "true",
      })
    ).toBe(true);
    expect(
      isPublicRegistrationEnabled({
        NODE_ENV: "development",
        ALLOW_PUBLIC_REGISTRATION: "false",
      })
    ).toBe(false);
    expect(
      isPublicRegistrationEnabled({
        NODE_ENV: "production",
        ALLOW_PUBLIC_REGISTRATION: "nonsense",
      })
    ).toBe(false);
  });

  it("keeps Google login off unless enabled and configured", () => {
    const env = {
      GOOGLE_OAUTH_CLIENT_ID: "id",
      GOOGLE_OAUTH_CLIENT_SECRET: "secret",
    };
    expect(googleCredentialsConfigured(env)).toBe(true);
    expect(isGoogleLoginEnabled(env)).toBe(false);
    expect(isGoogleLoginAvailable(env)).toBe(false);
    expect(
      isGoogleLoginEnabled({ ...env, GOOGLE_LOGIN_ENABLED: "true" })
    ).toBe(true);
    expect(
      isGoogleLoginAvailable({ ...env, GOOGLE_LOGIN_ENABLED: "true" })
    ).toBe(true);
    expect(
      isGoogleLoginAvailable({
        GOOGLE_LOGIN_ENABLED: "true",
        GOOGLE_OAUTH_CLIENT_ID: "id",
      })
    ).toBe(false);
  });
});
