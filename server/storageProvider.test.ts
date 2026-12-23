import fs from "fs";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import {
  LOCAL_STORAGE_ROOT,
  resolveWithinStorageRoot,
} from "./_core/storagePaths";
import { storagePut, storagePutExact } from "./storage";

const createdKeys: string[] = [];

function cleanup() {
  for (const key of createdKeys.splice(0)) {
    const abs = resolveWithinStorageRoot(key);
    if (abs) fs.rmSync(abs, { force: true });
  }
}

describe("StorageProvider-backed helpers", () => {
  afterEach(cleanup);

  it("storagePutExact writes the exact key without appending a random suffix", async () => {
    const key = `test-storage/${Date.now()}-exact.webp`;
    createdKeys.push(key);
    const result = await storagePutExact(key, Buffer.from("exact"), "image/webp");
    expect(result).toEqual({ key, url: `/manus-storage/${key}` });
    expect(fs.readFileSync(path.join(LOCAL_STORAGE_ROOT, key), "utf8")).toBe(
      "exact"
    );
  });

  it("legacy storagePut keeps its random suffix behaviour for non-images", async () => {
    const result = await storagePut(
      "test-storage/legacy.pdf",
      Buffer.from("legacy"),
      "application/pdf"
    );
    createdKeys.push(result.key);
    expect(result.key).toMatch(
      /^test-storage\/legacy_[a-f0-9]{8}\.pdf$/
    );
    expect(result.url).toBe(`/manus-storage/${result.key}`);
  });

  it("refuses image content types so images cannot bypass imageStore", async () => {
    await expect(
      storagePut("test-storage/photo.jpg", Buffer.from("x"), "image/jpeg")
    ).rejects.toThrow(/imageStore/);
  });

  it("rejects keys escaping the storage root", async () => {
    await expect(
      storagePutExact("../escape.webp", Buffer.from("x"), "image/webp")
    ).rejects.toThrow("Invalid storage key.");
  });
});
