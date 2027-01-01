// Browser-side image preparation: downscale phone photos to a 2400px bound and
// encode WebP before upload. Server-side validation stays authoritative.

import { translateRuntime } from "@/i18n/runtime";

export const MAX_CLIENT_IMAGE_EDGE = 2400;
export const MAX_CLIENT_INPUT_BYTES = 40 * 1024 * 1024;
export const MAX_CLIENT_OUTPUT_BYTES = 3.5 * 1024 * 1024;

export class ImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageUploadError";
  }
}

const GIF_MESSAGE = () => translateRuntime("common.imageUpload.gif");
const SVG_MESSAGE = () => translateRuntime("common.imageUpload.svg");
const UNSUPPORTED_MESSAGE = () =>
  translateRuntime("common.imageUpload.unsupported");
const TOO_LARGE_MESSAGE = () =>
  translateRuntime("common.imageUpload.tooLarge");
const COMPRESS_FAILED_MESSAGE = () =>
  translateRuntime("common.imageUpload.compressFailed");

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function fitImageDimensions(
  width: number,
  height: number,
  maxEdge = MAX_CLIENT_IMAGE_EDGE
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function assertSupportedImageFile(file: {
  type: string;
  name: string;
  size: number;
}) {
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (type === "image/gif" || name.endsWith(".gif")) {
    throw new ImageUploadError(GIF_MESSAGE());
  }
  if (type === "image/svg+xml" || name.endsWith(".svg")) {
    throw new ImageUploadError(SVG_MESSAGE());
  }
  const supported =
    type === "image/jpeg" ||
    type === "image/jpg" ||
    type === "image/png" ||
    type === "image/webp" ||
    type === "image/avif";
  if (!supported) throw new ImageUploadError(UNSUPPORTED_MESSAGE());
  if (file.size > MAX_CLIENT_INPUT_BYTES) {
    throw new ImageUploadError(TOO_LARGE_MESSAGE());
  }
}

function extensionForMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/avif") return "avif";
  return "webp";
}

function replaceExtension(fileName: string, extension: string): string {
  const base = (fileName || "image").replace(/\.[^./\\]+$/, "") || "image";
  return `${base}.${extension}`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ImageUploadError(translateRuntime("common.imageUpload.readFailed")));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mime, quality);
  });
}

async function decodeImageFile(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> path (older browsers / unusual files).
    }
  }
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new ImageUploadError(translateRuntime("common.imageUpload.readFailed")));
      image.src = objectUrl;
    });
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function drawToCanvas(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number,
  whiteBackground: boolean
) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageUploadError(COMPRESS_FAILED_MESSAGE());
  ctx.clearRect(0, 0, width, height);
  if (whiteBackground) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(source, 0, 0, width, height);
}

async function encodeWithinLimit(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const qualities = [0.85, 0.75, 0.65, 0.55];
  let workingWidth = width;
  let workingHeight = height;
  for (let scaleAttempt = 0; scaleAttempt < 3; scaleAttempt += 1) {
    for (const quality of qualities) {
      drawToCanvas(canvas, source, workingWidth, workingHeight, false);
      let blob = await canvasToBlob(canvas, "image/webp", quality);
      if (!blob || blob.type !== "image/webp") {
        drawToCanvas(canvas, source, workingWidth, workingHeight, true);
        blob = await canvasToBlob(canvas, "image/jpeg", quality);
      }
      if (!blob) continue;
      if (blob.size <= MAX_CLIENT_OUTPUT_BYTES) {
        return {
          blob,
          dataUrl: await blobToDataUrl(blob),
          width: workingWidth,
          height: workingHeight,
        };
      }
    }
    workingWidth = Math.max(1, Math.round(workingWidth * 0.8));
    workingHeight = Math.max(1, Math.round(workingHeight * 0.8));
  }
  throw new ImageUploadError(COMPRESS_FAILED_MESSAGE());
}

export type PreparedUploadImage = {
  fileName: string;
  dataUrl: string;
  originalBytes: number;
  outputBytes: number;
  width: number;
  height: number;
};

export async function prepareImageForUpload(
  file: File
): Promise<PreparedUploadImage> {
  assertSupportedImageFile(file);
  const decoded = await decodeImageFile(file);
  try {
    const target = fitImageDimensions(decoded.width, decoded.height);
    if (target.width <= 0 || target.height <= 0) {
      throw new ImageUploadError(
        translateRuntime("common.imageUpload.readFailed")
      );
    }
    const canvas = document.createElement("canvas");
    const encoded = await encodeWithinLimit(
      canvas,
      decoded.source,
      target.width,
      target.height
    );
    const mime = encoded.blob.type || "image/webp";
    return {
      fileName: replaceExtension(file.name, extensionForMime(mime)),
      dataUrl: encoded.dataUrl,
      originalBytes: file.size,
      outputBytes: encoded.blob.size,
      width: encoded.width,
      height: encoded.height,
    };
  } finally {
    decoded.cleanup();
  }
}

export function uploadResultMessage(
  originalBytes: number,
  optimizedBytes: number
): string {
  return translateRuntime("common.imageUpload.result", {
    original: formatBytes(originalBytes),
    optimized: formatBytes(optimizedBytes),
  });
}
