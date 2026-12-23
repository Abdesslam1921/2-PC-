import { describe, expect, it } from "vitest";
import {
  assertSupportedImageFile,
  fitImageDimensions,
  formatBytes,
  ImageUploadError,
  uploadResultMessage,
} from "./imageUpload";

describe("image upload helpers", () => {
  it("formats byte sizes for the merchant toast", () => {
    expect(formatBytes(3.1 * 1024 * 1024)).toBe("3.1MB");
    expect(formatBytes(180 * 1024)).toBe("180KB");
    expect(uploadResultMessage(3.1 * 1024 * 1024, 180 * 1024)).toBe(
      "تم ضغط الصورة: من 3.1MB إلى 180KB"
    );
  });

  it("fits dimensions inside 2400px without upscaling", () => {
    expect(fitImageDimensions(4000, 3000)).toEqual({ width: 2400, height: 1800 });
    expect(fitImageDimensions(3000, 4000)).toEqual({ width: 1800, height: 2400 });
    expect(fitImageDimensions(1200, 900)).toEqual({ width: 1200, height: 900 });
  });

  it("rejects GIF, SVG, unsupported types and oversized source files", () => {
    expect(() =>
      assertSupportedImageFile({ type: "image/gif", name: "a.gif", size: 10 })
    ).toThrow(/GIF/);
    expect(() =>
      assertSupportedImageFile({
        type: "image/svg+xml",
        name: "a.svg",
        size: 10,
      })
    ).toThrow(/SVG/);
    expect(() =>
      assertSupportedImageFile({ type: "image/bmp", name: "a.bmp", size: 10 })
    ).toThrow(ImageUploadError);
    expect(() =>
      assertSupportedImageFile({
        type: "image/jpeg",
        name: "photo.jpg",
        size: 41 * 1024 * 1024,
      })
    ).toThrow(/40MB/);
    expect(() =>
      assertSupportedImageFile({
        type: "image/jpeg",
        name: "photo.jpg",
        size: 8 * 1024 * 1024,
      })
    ).not.toThrow();
  });
});
