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

  it("legacy storagePut keeps its random suffix behaviour", async () => {
    const result = await storagePut(
      "test-storage/legacy.jpg",
      Buffer.from("legacy"),
      "image/jpeg"
    );
    createdKeys.push(result.key);
    expect(result.key).toMatch(
      /^test-storage\/legacy_[a-f0-9]{8}\.jpg$/
    );
    expect(result.url).toBe(`/manus-storage/${result.key}`);
  });

  it("rejects keys escaping the storage root", async () => {
    await expect(
      storagePutExact("../escape.webp", Buffer.from("x"), "image/webp")
    ).rejects.toThrow("Invalid storage key.");
  });
});
