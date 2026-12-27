import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  processAndStoreImage: vi.fn(),
}));

vi.mock("../media/imageStore", () => ({
  processAndStoreImage: mocks.processAndStoreImage,
}));

import { generateImage } from "./imageGeneration";
import { resetRateLimits } from "./rateLimit";

const originalFetch = globalThis.fetch;

function enableImage(extra: Record<string, string> = {}) {
  vi.stubEnv("AI_FEATURES_ENABLED", "true");
  vi.stubEnv("LANDING_IMAGE_ENABLED", "true");
  vi.stubEnv("LANDING_IMAGE_PROVIDER", "google");
  vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
  vi.stubEnv(
    "AI_USAGE_FILE",
    path.join(mkdtempSync(path.join(os.tmpdir(), "abdou-img-")), "usage.json")
  );
  for (const [key, value] of Object.entries(extra)) vi.stubEnv(key, value);
}

describe("generateImage storage scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimits();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    resetRateLimits();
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

  it("is blocked when the landing_image feature is disabled", async () => {
    enableImage();
    vi.stubEnv("LANDING_IMAGE_ENABLED", "false");
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    await expect(generateImage({ prompt: "scene", storeId: 7 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("calls Gemini image model directly and stores under generated/<storeId>/", async () => {
    enableImage();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  inlineData: {
                    mimeType: "image/png",
                    data: Buffer.from("fake-png-bytes").toString("base64"),
                  },
                },
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    mocks.processAndStoreImage.mockResolvedValue({
      url: "/manus-storage/generated/7/x-w1200.webp",
    });

    const result = await generateImage({ prompt: "scene", storeId: 7 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/v1beta/models/gemini-3.1-flash-lite-image:generateContent");
    expect(url).not.toContain("test-gemini-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "test-gemini-key"
    );
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig.responseModalities).toEqual(["TEXT", "IMAGE"]);
    expect(mocks.processAndStoreImage).toHaveBeenCalledWith(
      Buffer.from("fake-png-bytes"),
      { prefix: "generated/7", fileName: "generated" }
    );
    expect(result).toEqual({
      url: "/manus-storage/generated/7/x-w1200.webp",
    });
  });

  it("refuses to store a generated image when storeId is missing/invalid", async () => {
    enableImage();
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    await expect(
      generateImage({ prompt: "scene", storeId: 0 })
    ).rejects.toThrow("معرّف المتجر");
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(mocks.processAndStoreImage).not.toHaveBeenCalled();
  });
});
