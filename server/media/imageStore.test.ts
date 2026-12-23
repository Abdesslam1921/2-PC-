import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const mocks = vi.hoisted(() => ({
  storagePutExact: vi.fn(),
}));

vi.mock("../storage", () => ({
  storagePutExact: mocks.storagePutExact,
}));

import { processAndStoreImage } from "./imageStore";

async function makeJpeg(width: number, height: number) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 15, g: 130, b: 90 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe("processAndStoreImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storagePutExact.mockImplementation(
      async (key: string, _data: Buffer, _contentType: string) => ({
        key,
        url: `/manus-storage/${key}`,
      })
    );
  });

  it("stores only sanitized sizes and OG under the caller prefix, never the original", async () => {
    const input = await makeJpeg(800, 600);
    const result = await processAndStoreImage(input, {
      prefix: "storefront/7",
      fileName: "phone photo.jpg",
    });

    const calls = mocks.storagePutExact.mock.calls as Array<
      [string, Buffer, string]
    >;
    const keys = calls.map(call => call[0]);
    expect(keys).toHaveLength(4); // 320, 640, 800 + og
    expect(keys.filter(key => key.includes("-og-1200.jpg"))).toHaveLength(1);
    for (const key of keys) {
      expect(key.startsWith("storefront/7/")).toBe(true);
      expect(key).toMatch(/-w(320|640|800)\.webp$|-og-1200\.jpg$/);
    }
    expect(keys.some(key => key.endsWith(".original.jpg"))).toBe(false);
    expect(
      calls.every(call => call[2] === "image/webp" || call[2] === "image/jpeg")
    ).toBe(true);

    expect(result.url).toBe(`/manus-storage/${result.storageKey}`);
    expect(result.url).toMatch(/-w800\.webp$/);
    expect(result.variants.map(variant => variant.width)).toEqual([
      320, 640, 800,
    ]);
    expect(result.og.url).toMatch(/-og-1200\.jpg$/);
    expect(result.og.bytes).toBeLessThanOrEqual(300 * 1024);
    expect(result.originalBytes).toBe(input.length);
    expect(result.masterBytes).toBe(result.variants[result.variants.length - 1].bytes);
  });

  it("writes nothing when validation rejects SVG or GIF", async () => {
    await expect(
      processAndStoreImage(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        { prefix: "products/42" }
      )
    ).rejects.toThrow(/SVG/);
    await expect(
      processAndStoreImage(await sharp({
        create: { width: 8, height: 8, channels: 3, background: "#fff" },
      }).gif().toBuffer(), { prefix: "products/42" })
    ).rejects.toThrow(/GIF/);
    expect(mocks.storagePutExact).not.toHaveBeenCalled();
  });
});
