// Image processing core: validates real bytes, rejects SVG/GIF, bounds input
// dimensions (decompression bombs), auto-rotates, strips metadata (EXIF/GPS) and
// emits sanitized WebP sizes plus a compact OG JPEG. The original buffer is
// never persisted by callers.

import sharp, { type Metadata } from "sharp";
import {
  MAX_IMAGE_EDGE,
  OG_IMAGE_WIDTH,
  planImageWidths,
} from "../../shared/media/imageVariants";

export const MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_INPUT_PIXELS = 50_000_000;
export const MAX_INPUT_EDGE = 12_000;
export const OG_MAX_BYTES = 300 * 1024;
const WEBP_QUALITY = 82;
const OG_QUALITY_START = 82;
const OG_MIN_WIDTH = 640;

export type SupportedImageFormat = "jpeg" | "png" | "webp" | "avif";

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageValidationError";
  }
}

const UNSUPPORTED_MESSAGE =
  "نوع الصورة غير مدعوم. الصيغ المدعومة: JPG وPNG وWebP وAVIF.";
const GIF_MESSAGE =
  "صور GIF غير مدعومة. استعمل JPG أو PNG أو WebP أو AVIF.";
const SVG_MESSAGE =
  "صور SVG غير مدعومة. استعمل JPG أو PNG أو WebP أو AVIF.";
const SIZE_MESSAGE = "يجب ألا يتجاوز حجم الصورة 10 ميغابايت.";
const CORRUPT_MESSAGE = "تعذر قراءة الصورة. الملف تالف أو غير صالح.";
const DIMENSIONS_MESSAGE =
  "أبعاد الصورة كبيرة جداً. الحد الأقصى 50 ميغابكسل وبُعد أقصى 12000 بكسل.";

export type DetectedImageFormat =
  | SupportedImageFormat
  | "gif"
  | "svg"
  | "unknown";

function startsWithAscii(buffer: Buffer, ascii: string): boolean {
  if (buffer.length < ascii.length) return false;
  for (let i = 0; i < ascii.length; i += 1) {
    if (buffer[i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

function looksLikeSvg(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, 512)
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart()
    .toLowerCase();
  if (head.startsWith("<svg")) return true;
  if (head.startsWith("<?xml") || head.startsWith("<!--")) {
    return head.includes("<svg");
  }
  return false;
}

function looksLikeAvif(buffer: Buffer): boolean {
  if (buffer.length < 16) return false;
  if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const boxSize = buffer.readUInt32BE(0);
  const end = Math.min(
    buffer.length,
    boxSize >= 16 && boxSize <= buffer.length ? boxSize : 64
  );
  const brands = buffer.subarray(8, end);
  return (
    brands.includes(Buffer.from("avif")) || brands.includes(Buffer.from("avis"))
  );
}

/** Magic-byte detection. Never trusts the declared MIME type or extension. */
export function detectImageFormat(buffer: Buffer): DetectedImageFormat {
  if (buffer.length === 0) return "unknown";
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  if (startsWithAscii(buffer, "GIF87a") || startsWithAscii(buffer, "GIF89a")) {
    return "gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  if (looksLikeAvif(buffer)) return "avif";
  if (looksLikeSvg(buffer)) return "svg";
  return "unknown";
}

function sharpOptions() {
  return {
    limitInputPixels: MAX_INPUT_PIXELS,
    failOn: "error" as const,
    sequentialRead: true,
  };
}

export type ImageMetadataInfo = {
  format: SupportedImageFormat;
  width: number;
  height: number;
  orientedWidth: number;
  orientedHeight: number;
};

export async function inspectImage(buffer: Buffer): Promise<ImageMetadataInfo> {
  if (buffer.length === 0) {
    throw new ImageValidationError("الملف فارغ أو غير صالح.");
  }
  if (buffer.length > MAX_INPUT_BYTES) {
    throw new ImageValidationError(SIZE_MESSAGE);
  }
  const detected = detectImageFormat(buffer);
  if (detected === "gif") throw new ImageValidationError(GIF_MESSAGE);
  if (detected === "svg") throw new ImageValidationError(SVG_MESSAGE);
  if (detected === "unknown") throw new ImageValidationError(UNSUPPORTED_MESSAGE);

  if (detected === "png" && buffer.length >= 24) {
    // Read PNG IHDR dimensions before handing the file to libvips so a
    // decompression bomb is rejected without touching the decoder.
    const pngWidth = buffer.readUInt32BE(16);
    const pngHeight = buffer.readUInt32BE(20);
    if (
      pngWidth <= 0 ||
      pngHeight <= 0 ||
      pngWidth > MAX_INPUT_EDGE ||
      pngHeight > MAX_INPUT_EDGE ||
      pngWidth * pngHeight > MAX_INPUT_PIXELS
    ) {
      throw new ImageValidationError(DIMENSIONS_MESSAGE);
    }
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(buffer, sharpOptions()).metadata();
  } catch {
    throw new ImageValidationError(CORRUPT_MESSAGE);
  }
  if (!metadata.format) throw new ImageValidationError(CORRUPT_MESSAGE);
  const expectedSharpFormat =
    detected === "avif" ? "heif" : detected === "jpeg" ? "jpeg" : detected;
  if (metadata.format !== expectedSharpFormat) {
    throw new ImageValidationError(CORRUPT_MESSAGE);
  }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width <= 0 || height <= 0) {
    throw new ImageValidationError(CORRUPT_MESSAGE);
  }
  if (
    width > MAX_INPUT_EDGE ||
    height > MAX_INPUT_EDGE ||
    width * height > MAX_INPUT_PIXELS
  ) {
    throw new ImageValidationError(DIMENSIONS_MESSAGE);
  }
  const orientation = metadata.orientation ?? 1;
  const swapped = orientation >= 5 && orientation <= 8;
  return {
    format: detected,
    width,
    height,
    orientedWidth: swapped ? height : width,
    orientedHeight: swapped ? width : height,
  };
}

export type ProcessedVariant = {
  width: number;
  height: number;
  bytes: number;
  data: Buffer;
};

export type ProcessedImage = {
  format: SupportedImageFormat;
  originalBytes: number;
  width: number;
  height: number;
  masterBytes: number;
  variants: ProcessedVariant[];
  og: ProcessedVariant;
};

async function renderWebp(input: Buffer, width?: number) {
  let pipeline = sharp(input, sharpOptions()).rotate();
  if (width) {
    pipeline = pipeline.resize({ width, withoutEnlargement: true });
  }
  return pipeline
    .webp({ quality: WEBP_QUALITY, effort: 4 })
    .toBuffer({ resolveWithObject: true });
}

async function renderOg(input: Buffer): Promise<ProcessedVariant> {
  let width = OG_IMAGE_WIDTH;
  let quality = OG_QUALITY_START;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const { data, info } = await sharp(input, sharpOptions())
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    if (info.size <= OG_MAX_BYTES) {
      return {
        width: info.width,
        height: info.height,
        bytes: info.size,
        data,
      };
    }
    if (quality > 50) {
      quality = Math.max(50, quality - 8);
    } else {
      const nextWidth = Math.round(width * 0.85);
      if (nextWidth < OG_MIN_WIDTH) break;
      width = nextWidth;
    }
  }
  throw new ImageValidationError("تعذر تجهيز نسخة OG ضمن الحجم المسموح.");
}

export async function processImageBuffer(input: Buffer): Promise<ProcessedImage> {
  const meta = await inspectImage(input);

  const masterRendered = await sharp(input, sharpOptions())
    .rotate()
    .resize({
      width: MAX_IMAGE_EDGE,
      height: MAX_IMAGE_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  const masterWidth = masterRendered.info.width;
  const masterHeight = masterRendered.info.height;
  const widths = planImageWidths(masterWidth);
  const variants: ProcessedVariant[] = [];
  for (const width of widths) {
    if (width === masterWidth) {
      variants.push({
        width: masterWidth,
        height: masterHeight,
        bytes: masterRendered.info.size,
        data: masterRendered.data,
      });
      continue;
    }
    const rendered = await renderWebp(input, width);
    variants.push({
      width: rendered.info.width,
      height: rendered.info.height,
      bytes: rendered.info.size,
      data: rendered.data,
    });
  }

  const og = await renderOg(input);
  const master = variants[variants.length - 1];
  return {
    format: meta.format,
    originalBytes: input.length,
    width: master.width,
    height: master.height,
    masterBytes: master.bytes,
    variants,
    og,
  };
}
