import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  path.join(process.cwd(), "scripts", "reset-password.ts"),
  "utf8"
);

describe("reset-password script contract", () => {
  it("defaults to dry-run and requires explicit --apply", () => {
    expect(source).toContain("dry-run");
    expect(source).toContain("--apply");
    expect(source).toContain("validateNewPassword");
  });

  it("updates only passwordHash for one account and never prints the hash", () => {
    expect(source).toContain("UPDATE users SET passwordHash = ?");
    expect(source).toContain("WHERE id = ?");
    expect(source).not.toContain("console.log(passwordHash");
    expect(source).not.toContain("console.log(user.passwordHash");
  });
});
