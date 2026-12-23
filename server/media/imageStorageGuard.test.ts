import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      out.push(...listTsFiles(full));
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".ts") &&
      !entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".spec.ts")
    ) {
      out.push(full);
    }
  }
  return out;
}

// storagePut is the legacy raw writer. Images must go through the sanitizing
// pipeline (server/media/imageStore.ts -> processAndStoreImage). Only these
// explicitly non-image call sites are allowed to mention storagePut.
const ALLOWED_STORAGE_PUT_FILES = new Set([
  "server/storage.ts",
  "server/routers/delivery.ts", // PDF shipping label / octet-stream stub
  "server/routers/products.ts", // paid digital file (non-image extension allowlist)
  "server/whatsappMedia.ts", // short chat videos only; images use imageStore
]);

describe("image storage guard", () => {
  it("fails if storagePut is used for images outside imageStore", () => {
    const files = listTsFiles(path.resolve("server"));
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(process.cwd(), file).split(path.sep).join("/");
      const source = fs.readFileSync(file, "utf8");
      if (!/\bstoragePut\s*\(/.test(source)) continue;
      if (!ALLOWED_STORAGE_PUT_FILES.has(rel)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  it("keeps image content types out of the legacy storagePut writer", () => {
    const source = fs.readFileSync(
      path.resolve("server/storage.ts"),
      "utf8"
    );
    expect(source).toMatch(/startsWith\("image\/"\)/);
    expect(source).toMatch(/Image uploads must use the image pipeline/);
  });
});
