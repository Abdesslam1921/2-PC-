import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  processAndStoreImage: vi.fn(),
}));

vi.mock("./env", () => ({
  ENV: {
    forgeApiUrl: "https://forge.test",
    forgeApiKey: "test-key",
  },
}));
vi.mock("../media/imageStore", () => ({
  processAndStoreImage: mocks.processAndStoreImage,
}));

import { generateImage } from "./imageGeneration";

const originalFetch = globalThis.fetch;

describe("generateImage storage scoping", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.clearAllMocks();
  });

  it("stores generated images under generated/<storeId>/ through the image pipeline", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        image: {
          b64Json: Buffer.from("fake-png-bytes").toString("base64"),
          mimeType: "image/png",
        },
      }),
    }) as unknown as typeof fetch;
    mocks.processAndStoreImage.mockResolvedValue({
      url: "/manus-storage/generated/7/x-w1200.webp",
    });

    const result = await generateImage({ prompt: "scene", storeId: 7 });

    expect(mocks.processAndStoreImage).toHaveBeenCalledWith(
      Buffer.from("fake-png-bytes"),
      { prefix: "generated/7", fileName: "generated" }
    );
    expect(result).toEqual({
      url: "/manus-storage/generated/7/x-w1200.webp",
    });
  });

  it("refuses to store a generated image when storeId is missing/invalid", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        image: { b64Json: Buffer.from("fake").toString("base64"), mimeType: "image/png" },
      }),
    }) as unknown as typeof fetch;
    await expect(
      generateImage({ prompt: "scene", storeId: 0 })
    ).rejects.toThrow("معرّف المتجر");
    expect(mocks.processAndStoreImage).not.toHaveBeenCalled();
  });
});
