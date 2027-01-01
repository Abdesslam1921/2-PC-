import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  path.join(process.cwd(), "scripts", "create-owner.ts"),
  "utf8"
);

describe("create-owner script contract", () => {
  it("defaults to dry-run and requires explicit --apply", () => {
    expect(source).toContain("dry-run");
    expect(source).toContain("--apply");
    expect(source).toContain("OWNER_PASSWORD");
    expect(source).toContain("--password-stdin");
  });

  it("creates a super_admin owner via the single store creation path", () => {
    expect(source).toContain("'super_admin'");
    expect(source).toContain("createStoreWithDefaultStorefront(");
    expect(source).not.toMatch(/INSERT\s+INTO\s+[`"']?stores\b/i);
    expect(source).not.toContain("--password=");
    expect(source).not.toMatch(/flag:\s*"--password"/);
  });

  it("never logs the password", () => {
    expect(source).not.toMatch(/console\.(?:log|error)\([^)]*\bpassword(?:Hash)?\s*[,)]/i);
    expect(source).not.toContain("console.log(password");
    expect(source).not.toContain("console.error(password");
  });
});
