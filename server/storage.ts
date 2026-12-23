// Legacy storage helpers (kept for existing callers). New image uploads use the
// image pipeline, which writes exact keys through StorageProvider. `storagePut`
// keeps its historical random-suffix behaviour and `/manus-storage/{key}` URLs
// so already-stored links remain valid.

import { ENV } from "./_core/env";
import {
  resolveWithinStorageRoot,
  sanitizeStorageKey,
} from "./_core/storagePaths";
import {
  isProtectedStorageKey,
  MEDIA_URL_TTL_MS,
  signMediaUrl,
} from "./_core/mediaSignature";
import { getStorageProvider } from "./storageProvider";

function normalizeKey(relKey: string): string {
  // Same containment rules as the /manus-storage proxy: a key coming from any
  // caller must never be able to escape the storage root (write or read).
  const key = sanitizeStorageKey(relKey.replace(/^\/+/, ""));
  if (!key) throw new Error("Invalid storage key.");
  if (!resolveWithinStorageRoot(key)) throw new Error("Invalid storage key.");
  return key;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

function toBuffer(data: Buffer | Uint8Array | string): Buffer {
  if (Buffer.isBuffer(data)) return data;
  if (typeof data === "string") return Buffer.from(data, "utf8");
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
}

/** Legacy upload: appends a random suffix before writing through the provider. */
export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  if (contentType.toLowerCase().startsWith("image/")) {
    throw new Error("Image uploads must use the image pipeline (imageStore).");
  }
  const key = appendHashSuffix(normalizeKey(relKey));
  return getStorageProvider().put(key, toBuffer(data), contentType);
}

/** Write at an exact, caller-chosen key (no random suffix). */
export async function storagePutExact(
  relKey: string,
  data: Buffer,
  contentType: string
): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return getStorageProvider().put(key, data, contentType);
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/manus-storage/${key}` };
}

export async function storageGetSignedUrl(relKey: string): Promise<string> {
  const key = normalizeKey(relKey);

  // Local fallback (no Forge): paid digital files must NOT be exposed through
  // the public /manus-storage proxy, so hand back a short-lived HMAC-signed
  // /api/media URL instead. Public assets keep the plain proxy URL.
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
    if (isProtectedStorageKey(key)) return signMediaUrl(key, MEDIA_URL_TTL_MS);
    return `/manus-storage/${key}`;
  }

  const forgeUrl = ENV.forgeApiUrl.replace(/\/+$/, "");
  const forgeKey = ENV.forgeApiKey;
  const getUrl = new URL("v1/storage/presign/get", forgeUrl + "/");
  getUrl.searchParams.set("path", key);

  const resp = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${forgeKey}` },
  });

  if (!resp.ok) {
    const msg = await resp.text().catch(() => resp.statusText);
    throw new Error(`Storage signed URL failed (${resp.status}): ${msg}`);
  }

  const { url } = (await resp.json()) as { url: string };
  return url;
}
