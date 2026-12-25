import { describe, expect, it } from "vitest";
import {
  generateTemporaryPassword,
  parseResetPasswordArgs,
  validateNewPassword,
} from "./passwordReset";

describe("passwordReset helpers", () => {
  it("parses flags and value pairs", () => {
    expect(
      parseResetPasswordArgs([
        "--email",
        "Owner@Example.com",
        "--password",
        "supersecret",
        "--apply",
      ])
    ).toEqual({
      email: "Owner@Example.com",
      openId: null,
      password: "supersecret",
      apply: true,
      help: false,
    });
    expect(
      parseResetPasswordArgs([
        "--open-id=email_123",
        "--password=another-secret",
        "--dry-run",
      ])
    ).toEqual({
      email: null,
      openId: "email_123",
      password: "another-secret",
      apply: false,
      help: false,
    });
  });

  it("rejects unknown flags and missing values", () => {
    expect(() => parseResetPasswordArgs(["--nope"])).toThrow();
    expect(() => parseResetPasswordArgs(["--email"])).toThrow();
    expect(() => parseResetPasswordArgs(["--password", "--apply"])).toThrow();
  });

  it("validates password length and generates strong temporary passwords", () => {
    expect(validateNewPassword("short")).not.toBeNull();
    expect(validateNewPassword("12345678")).toBeNull();
    expect(validateNewPassword("x".repeat(129))).not.toBeNull();
    const first = generateTemporaryPassword();
    const second = generateTemporaryPassword();
    expect(first.length).toBeGreaterThanOrEqual(16);
    expect(first).not.toBe(second);
    expect(first).not.toMatch(/\s/);
  });
});
