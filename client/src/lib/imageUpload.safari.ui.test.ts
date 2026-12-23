// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prepareImageForUpload } from "./imageUpload";

class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 4000;
  naturalHeight = 3000;
  width = 4000;
  height = 3000;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

describe("prepareImageForUpload — browser codec fallback", () => {
  let fillRect: ReturnType<typeof vi.fn>;
  let requestedTypes: string[];

  beforeEach(() => {
    fillRect = vi.fn();
    requestedTypes = [];
    vi.stubGlobal("Image", FakeImage);
    vi.stubGlobal("createImageBitmap", undefined);
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:test-image"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      fillRect,
      drawImage: vi.fn(),
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("detects Safari returning a non-WebP blob and falls back to JPEG", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      function (callback, type) {
        requestedTypes.push(String(type));
        if (type === "image/webp") {
          // Safari-style response: ignores WebP and hands back JPEG bytes/type.
          callback(new Blob(["not-webp"], { type: "image/jpeg" }));
          return;
        }
        if (type === "image/jpeg") {
          callback(new Blob(["jpeg-bytes"], { type: "image/jpeg" }));
          return;
        }
        callback(null);
      }
    );
    const file = new File([new Uint8Array([1, 2, 3])], "photo.png", {
      type: "image/png",
    });
    const result = await prepareImageForUpload(file);
    expect(requestedTypes.slice(0, 2)).toEqual(["image/webp", "image/jpeg"]);
    expect(result.fileName).toBe("photo.jpg");
    expect(result.dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
    expect(fillRect).toHaveBeenCalled();
    expect(result.width).toBe(2400);
    expect(result.height).toBe(1800);
  });

  it("keeps WebP output when the browser supports it", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      function (callback, type) {
        requestedTypes.push(String(type));
        if (type === "image/webp") {
          callback(new Blob(["webp-bytes"], { type: "image/webp" }));
          return;
        }
        callback(null);
      }
    );
    const file = new File([new Uint8Array([1, 2, 3])], "photo.png", {
      type: "image/png",
    });
    const result = await prepareImageForUpload(file);
    expect(requestedTypes[0]).toBe("image/webp");
    expect(result.fileName).toBe("photo.webp");
    expect(result.dataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(fillRect).not.toHaveBeenCalled();
  });
});
