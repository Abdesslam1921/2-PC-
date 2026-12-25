import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  beforeEach(() => {
    vi.stubEnv("AI_FEATURES_ENABLED", "true");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("is blocked when the AI kill switch is off", async () => {
    vi.stubEnv("AI_FEATURES_ENABLED", "false");
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    await expect(generateImage({ prompt: "scene", storeId: 7 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(mocks.processAndStoreImage).not.toHaveBeenCalled();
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
