// WhatsApp chat media upload rules (owner dashboard + call center agent).
// Feature inventory: buyers receive packaging photos/videos via WhatsApp, so
// the needed media kinds are images (JPG/PNG/WebP/AVIF) and short videos
// (MP4/WebM). No PDF/audio/admin documents are accepted by this feature.
// Images go through the sanitizing image pipeline; everything is validated by
// magic bytes and stored under the owning store's order folder.

import crypto from "crypto";
import { getStoreOrderForMedia } from "./db";
import { storagePut } from "./storage";
import {
  detectImageFormat,
  ImageValidationError,
} from "./media/imageProcess";
import { processAndStoreImage } from "./media/imageStore";

export const MAX_WHATSAPP_REQUEST_BYTES = 16 * 1024 * 1024;
export const MAX_WHATSAPP_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_WHATSAPP_VIDEO_BYTES = 15 * 1024 * 1024;
export const WHATSAPP_UPLOAD_RATE_LIMIT = 30;
export const WHATSAPP_UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000;

export class WhatsAppUploadError extends Error {
  constructor(
    message: string,
    readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "WhatsAppUploadError";
  }
}

const MP4_BRAND_LIST = [
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "m4v ",
  "msnv",
  "dash",
  "3gp4",
  "3gp5",
  "3gp6",
];
const MP4_BRANDS = new Set(MP4_BRAND_LIST);

function isMp4(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const boxSize = buffer.readUInt32BE(0);
  const end = Math.min(
    buffer.length,
    boxSize >= 16 && boxSize <= buffer.length ? boxSize : 64
  );
  const major = buffer.subarray(8, 12).toString("ascii");
  if (MP4_BRANDS.has(major)) return true;
  const brands = buffer.subarray(8, end).toString("latin1");
  for (const brand of MP4_BRAND_LIST) {
    if (brands.includes(brand)) return true;
  }
  return false;
}

function isWebm(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  if (
    buffer[0] !== 0x1a ||
    buffer[1] !== 0x45 ||
    buffer[2] !== 0xdf ||
    buffer[3] !== 0xa3
  ) {
    return false;
  }
  return buffer.subarray(0, 64).toString("latin1").includes("webm");
}

export type WhatsAppMediaKind = {
  kind: "image" | "video";
  extension: "jpg" | "png" | "webp" | "avif" | "mp4" | "webm";
  contentType: string;
};

export function detectWhatsAppMedia(buffer: Buffer): WhatsAppMediaKind {
  if (buffer.length === 0) {
    throw new WhatsAppUploadError("الملف فارغ أو غير صالح.");
  }
  const imageFormat = detectImageFormat(buffer);
  if (imageFormat === "gif") {
    throw new WhatsAppUploadError(
      "صور GIF غير مدعومة. استعمل JPG أو PNG أو WebP."
    );
  }
  if (imageFormat === "svg") {
    throw new WhatsAppUploadError(
      "صور SVG غير مدعومة. استعمل JPG أو PNG أو WebP."
    );
  }
  if (imageFormat !== "unknown") {
    const extension = imageFormat === "jpeg" ? "jpg" : imageFormat;
    const contentType =
      imageFormat === "jpeg"
        ? "image/jpeg"
        : `image/${imageFormat}`;
    return { kind: "image", extension, contentType };
  }
  if (isMp4(buffer)) {
    return { kind: "video", extension: "mp4", contentType: "video/mp4" };
  }
  if (isWebm(buffer)) {
    return { kind: "video", extension: "webm", contentType: "video/webm" };
  }
  throw new WhatsAppUploadError(
    "نوع الملف غير مدعوم. المسموح: صور JPG/PNG/WebP/AVIF أو فيديو MP4/WebM."
  );
}

export async function verifyWhatsAppOrder(storeId: number, orderId: number) {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new WhatsAppUploadError("رقم الطلب غير صالح.");
  }
  const order = await getStoreOrderForMedia(storeId, orderId);
  if (!order) {
    throw new WhatsAppUploadError(
      "الطلب غير موجود أو لا يخص متجرك.",
      404
    );
  }
  return order;
}

export async function storeWhatsAppMedia({
  storeId,
  orderId,
  buffer,
  originalFilename,
}: {
  storeId: number;
  orderId: number;
  buffer: Buffer;
  originalFilename: string;
}): Promise<{ url: string; storageKey: string; kind: "image" | "video" }> {
  const detected = detectWhatsAppMedia(buffer);
  const prefix = `whatsapp-media/${storeId}/order-${orderId}`;

  if (detected.kind === "image") {
    if (buffer.length > MAX_WHATSAPP_IMAGE_BYTES) {
      throw new WhatsAppUploadError(
        "حجم الصورة كبير جداً. الحد الأقصى 10MB.",
        413
      );
    }
    try {
      const stored = await processAndStoreImage(buffer, {
        prefix,
        fileName: originalFilename,
      });
      // WhatsApp image messages expect a broadly supported format; use the
      // sanitized 1200px JPEG produced by the same pipeline.
      return { url: stored.og.url, storageKey: stored.storageKey, kind: "image" };
    } catch (error) {
      if (error instanceof ImageValidationError) {
        throw new WhatsAppUploadError(error.message, 400);
      }
      throw error;
    }
  }

  if (buffer.length > MAX_WHATSAPP_VIDEO_BYTES) {
    throw new WhatsAppUploadError(
      "حجم الفيديو كبير جداً. الحد الأقصى 15MB.",
      413
    );
  }
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const stored = await storagePut(
    `${prefix}/${Date.now()}-${suffix}.${detected.extension}`,
    buffer,
    detected.contentType
  );
  return { url: stored.url, storageKey: stored.key, kind: "video" };
}
