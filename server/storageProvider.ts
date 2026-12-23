// Swappable storage layer. New upload pipelines write through a StorageProvider
// so local disk can later be replaced by S3/R2 without touching callers. The
// legacy Forge provider keeps the existing presigned-URL flow working.
//
// Keys passed to `put` are exact keys: callers own uniqueness (for example a
// content hash suffix), and no random suffix is appended here.

import fs from "fs";
import path from "path";
import { ENV } from "./_core/env";
import { LOCAL_STORAGE_ROOT, resolveWithinStorageRoot } from "./_core/storagePaths";

export interface StoredObject {
  key: string;
  url: string;
}

export interface StorageProvider {
  readonly kind: "local" | "forge";
  put(key: string, data: Buffer, contentType: string): Promise<StoredObject>;
}

function publicUrl(key: string): string {
  return `/manus-storage/${key}`;
}

const localStorageProvider: StorageProvider = {
  kind: "local",
  async put(key, data) {
    const absPath = resolveWithinStorageRoot(key);
    if (!absPath) throw new Error("Invalid storage key.");
    await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
    await fs.promises.writeFile(absPath, data);
    return { key, url: publicUrl(key) };
  },
};

function forgeConfig() {
  const forgeUrl = ENV.forgeApiUrl;
  const forgeKey = ENV.forgeApiKey;
  if (!forgeUrl || !forgeKey) {
    throw new Error(
      "Storage config missing: set BUILT_IN_FORGE_API_URL and BUILT_IN_FORGE_API_KEY"
    );
  }
  return { forgeUrl: forgeUrl.replace(/\/+$/, ""), forgeKey };
}

const forgeStorageProvider: StorageProvider = {
  kind: "forge",
  async put(key, data, contentType) {
    const { forgeUrl, forgeKey } = forgeConfig();
    const presignUrl = new URL("v1/storage/presign/put", forgeUrl + "/");
    presignUrl.searchParams.set("path", key);

    const presignResp = await fetch(presignUrl, {
      headers: { Authorization: `Bearer ${forgeKey}` },
    });
    if (!presignResp.ok) {
      const msg = await presignResp.text().catch(() => presignResp.statusText);
      throw new Error(`Storage presign failed (${presignResp.status}): ${msg}`);
    }
    const { url: s3Url } = (await presignResp.json()) as { url: string };
    if (!s3Url) throw new Error("Forge returned empty presign URL");

    const blob = new Blob([data as any], { type: contentType });
    const uploadResp = await fetch(s3Url, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: blob,
    });
    if (!uploadResp.ok) {
      throw new Error(`Storage upload to S3 failed (${uploadResp.status})`);
    }
    return { key, url: publicUrl(key) };
  },
};

export function getStorageProvider(): StorageProvider {
  return ENV.forgeApiUrl && ENV.forgeApiKey
    ? forgeStorageProvider
    : localStorageProvider;
}
