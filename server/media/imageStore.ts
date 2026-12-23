// Stores processed images through the swappable storage provider. Only
// sanitized WebP sizes and the OG JPEG are written; the original buffer (which
// may carry EXIF/GPS) is never persisted.

import crypto from "crypto";
import { storagePutExact } from "../storage";
import {
  imageOgKey,
  imageVariantKey,
} from "../../shared/media/imageVariants";
import { processImageBuffer } from "./imageProcess";

const MAX_CONCURRENT_JOBS = 2;
let activeJobs = 0;
const waiting: Array<() => void> = [];

function releaseSlot() {
  const next = waiting.shift();
  if (next) {
    // The slot is handed directly to the next waiter (active count unchanged).
    next();
    return;
  }
  activeJobs = Math.max(0, activeJobs - 1);
}

async function acquireSlot(): Promise<() => void> {
  if (activeJobs < MAX_CONCURRENT_JOBS) {
    activeJobs += 1;
    return releaseSlot;
  }
  return new Promise(resolve => {
    waiting.push(() => resolve(releaseSlot));
  });
}

export type StoredImageVariant = {
  width: number;
  height: number;
  bytes: number;
  key: string;
  url: string;
};

export type StoredImageResult = {
  /** Master (largest) WebP variant. Its filename encodes the width. */
  url: string;
  storageKey: string;
  width: number;
  height: number;
  masterBytes: number;
  originalBytes: number;
  totalStoredBytes: number;
  variants: StoredImageVariant[];
  og: {
    width: number;
    height: number;
    bytes: number;
    key: string;
    url: string;
  };
};

export type ProcessAndStoreOptions = {
  /** Storage folder prefix owned by the caller, e.g. `products/42`. */
  prefix: string;
  fileName?: string;
};

function safePrefix(prefix: string): string {
  const cleaned = prefix
    .replace(/\\/g, "/")
    .split("/")
    .filter(segment => segment.length > 0 && segment !== "." && segment !== "..")
    .map(segment => segment.replace(/[^a-zA-Z0-9._-]/g, "-"))
    .join("/");
  if (!cleaned) throw new Error("Invalid image storage prefix.");
  return cleaned;
}

function baseKeyFor(prefix: string, input: Buffer, fileName?: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(input)
    .digest("hex")
    .slice(0, 8);
  const unique = crypto.randomUUID().replace(/-/g, "").slice(0, 6);
  const name = (fileName ?? "")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 24);
  const parts = [Date.now().toString(36), name || "img", hash, unique];
  return `${safePrefix(prefix)}/${parts.join("-")}`;
}

export async function processAndStoreImage(
  input: Buffer,
  options: ProcessAndStoreOptions
): Promise<StoredImageResult> {
  const release = await acquireSlot();
  try {
    const processed = await processImageBuffer(input);
    const baseKey = baseKeyFor(options.prefix, input, options.fileName);

    const storedVariants: StoredImageVariant[] = await Promise.all(
      processed.variants.map(async variant => {
        const key = imageVariantKey(baseKey, variant.width);
        const stored = await storagePutExact(key, variant.data, "image/webp");
        return {
          width: variant.width,
          height: variant.height,
          bytes: variant.bytes,
          key: stored.key,
          url: stored.url,
        };
      })
    );

    const ogKey = imageOgKey(baseKey);
    const storedOg = await storagePutExact(
      ogKey,
      processed.og.data,
      "image/jpeg"
    );

    const master = storedVariants[storedVariants.length - 1];
    const totalStoredBytes =
      storedVariants.reduce((sum, variant) => sum + variant.bytes, 0) +
      processed.og.bytes;

    return {
      url: master.url,
      storageKey: master.key,
      width: master.width,
      height: master.height,
      masterBytes: master.bytes,
      originalBytes: processed.originalBytes,
      totalStoredBytes,
      variants: storedVariants,
      og: {
        width: processed.og.width,
        height: processed.og.height,
        bytes: processed.og.bytes,
        key: storedOg.key,
        url: storedOg.url,
      },
    };
  } finally {
    release();
  }
}
