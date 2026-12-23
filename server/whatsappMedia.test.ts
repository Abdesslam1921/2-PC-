import { describe, expect, it, vi, beforeEach } from "vitest";
import { EventEmitter } from "events";
import type { IncomingMessage } from "http";
import sharp from "sharp";

const mocks = vi.hoisted(() => ({
  getStoreOrderForMedia: vi.fn(),
  storagePut: vi.fn(),
  processAndStoreImage: vi.fn(),
}));

vi.mock("./db", () => ({
  getStoreOrderForMedia: mocks.getStoreOrderForMedia,
}));
vi.mock("./storage", () => ({
  storagePut: mocks.storagePut,
}));
vi.mock("./media/imageStore", () => ({
  processAndStoreImage: mocks.processAndStoreImage,
}));

import {
  detectWhatsAppMedia,
  storeWhatsAppMedia,
  verifyWhatsAppOrder,
  WhatsAppUploadError,
} from "./whatsappMedia";
import {
  parseFormData,
  PayloadTooLargeError,
} from "./fileUpload";

async function jpegBuffer() {
  return sharp({
    create: { width: 32, height: 32, channels: 3, background: "#123456" },
  })
    .jpeg()
    .toBuffer();
}

describe("WhatsApp media validation (magic bytes)", () => {
  it("accepts JPEG/PNG/WebP images and MP4/WebM videos", async () => {
    const jpeg = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#fff" },
    })
      .jpeg()
      .toBuffer();
    const png = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#fff" },
    })
      .png()
      .toBuffer();
    const webp = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#fff" },
    })
      .webp()
      .toBuffer();
    expect(detectWhatsAppMedia(jpeg).kind).toBe("image");
    expect(detectWhatsAppMedia(png).extension).toBe("png");
    expect(detectWhatsAppMedia(webp).extension).toBe("webp");

    const mp4 = Buffer.from(
      "\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2avc1mp41"
    );
    const webm = Buffer.concat([
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
      Buffer.from("webm"),
      Buffer.alloc(16),
    ]);
    expect(detectWhatsAppMedia(mp4)).toMatchObject({
      kind: "video",
      extension: "mp4",
    });
    expect(detectWhatsAppMedia(webm)).toMatchObject({
      kind: "video",
      extension: "webm",
    });
  });

  it("rejects HTML, SVG, GIF and unknown blobs with Arabic messages", () => {
    expect(() =>
      detectWhatsAppMedia(Buffer.from("<html><script>alert(1)</script></html>"))
    ).toThrow(/غير مدعوم/);
    expect(() =>
      detectWhatsAppMedia(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')
      )
    ).toThrow(/SVG/);
    expect(() =>
      detectWhatsAppMedia(Buffer.from("GIF89a" + "\0".repeat(20)))
    ).toThrow(/GIF/);
    expect(() => detectWhatsAppMedia(Buffer.from("<script>alert(1)</script>"))).toThrow(
      WhatsAppUploadError
    );
  });
});

describe("WhatsApp order ownership", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects an order that does not belong to the store", async () => {
    mocks.getStoreOrderForMedia.mockResolvedValueOnce(null);
    await expect(verifyWhatsAppOrder(7, 99)).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mocks.getStoreOrderForMedia).toHaveBeenCalledWith(7, 99);
  });

  it("accepts an order scoped to the store", async () => {
    mocks.getStoreOrderForMedia.mockResolvedValueOnce({ id: 99 });
    await expect(verifyWhatsAppOrder(7, 99)).resolves.toEqual({ id: 99 });
  });
});

describe("storeWhatsAppMedia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.processAndStoreImage.mockResolvedValue({
      url: "/manus-storage/whatsapp-media/7/order-99/x-w800.webp",
      storageKey: "whatsapp-media/7/order-99/x-w800.webp",
      og: { url: "/manus-storage/whatsapp-media/7/order-99/x-og-1200.jpg" },
    });
    mocks.storagePut.mockImplementation(
      async (key: string, _data: Buffer, _type: string) => ({
        key,
        url: `/manus-storage/${key}`,
      })
    );
  });

  it("routes chat images through imageProcess and returns the sanitized JPEG URL", async () => {
    const buffer = await jpegBuffer();
    const result = await storeWhatsAppMedia({
      storeId: 7,
      orderId: 99,
      buffer,
      originalFilename: "pack.jpg",
    });
    expect(mocks.processAndStoreImage).toHaveBeenCalledWith(buffer, {
      prefix: "whatsapp-media/7/order-99",
      fileName: "pack.jpg",
    });
    expect(result.kind).toBe("image");
    expect(result.url).toBe(
      "/manus-storage/whatsapp-media/7/order-99/x-og-1200.jpg"
    );
    expect(mocks.storagePut).not.toHaveBeenCalled();
  });

  it("stores short videos without the image pipeline and rejects HTML", async () => {
    const mp4 = Buffer.concat([
      Buffer.from("\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2avc1mp41"),
      Buffer.alloc(32),
    ]);
    const result = await storeWhatsAppMedia({
      storeId: 7,
      orderId: 99,
      buffer: mp4,
      originalFilename: "clip.mp4",
    });
    expect(result.kind).toBe("video");
    expect(mocks.storagePut).toHaveBeenCalledOnce();
    expect(mocks.processAndStoreImage).not.toHaveBeenCalled();

    await expect(
      storeWhatsAppMedia({
        storeId: 7,
        orderId: 99,
        buffer: Buffer.from("<html></html>"),
        originalFilename: "x.html",
      })
    ).rejects.toThrow(/غير مدعوم/);
    expect(mocks.storagePut).toHaveBeenCalledOnce();
  });
});

describe("parseFormData — streaming byte cap", () => {
  function mockRequest(contentType: string) {
    const req = new EventEmitter() as EventEmitter & {
      headers: Record<string, string>;
      resume: () => void;
      pause: () => void;
      destroy: () => void;
    };
    req.headers = { "content-type": contentType };
    req.resume = vi.fn();
    req.pause = vi.fn();
    req.destroy = vi.fn();
    return req;
  }

  it("rejects oversized bodies while streaming without buffering the full body", async () => {
    const req = mockRequest("multipart/form-data; boundary=BOUND");
    const promise = parseFormData(req as unknown as IncomingMessage, {
      maxBytes: 1024,
    });
    const chunk = Buffer.alloc(512, 1);
    // Push chunks well past the cap; the parser must reject immediately without
    // waiting for the stream to end.
    for (let i = 0; i < 4; i += 1) req.emit("data", chunk);
    await expect(promise).rejects.toBeInstanceOf(PayloadTooLargeError);
    expect(req.pause).toHaveBeenCalled();
    expect(req.resume).not.toHaveBeenCalled();
    // Further chunks after rejection must not be buffered/processed.
    expect(() => req.emit("data", chunk)).not.toThrow();
  });

  it("still parses a normal multipart upload under the cap", async () => {
    const boundary = "BOUND";
    const body = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="orderId"\r\n\r\n99\r\n` +
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.bin"\r\nContent-Type: application/octet-stream\r\n\r\nhello\r\n` +
        `--${boundary}--\r\n`
    );
    const req = mockRequest(`multipart/form-data; boundary=${boundary}`);
    const promise = parseFormData(req as unknown as IncomingMessage, {
      maxBytes: 4096,
    });
    req.emit("data", body);
    req.emit("end");
    const parsed = await promise;
    expect(parsed.fields.orderId).toBe("99");
    expect(parsed.files.file?.buffer?.toString("utf8")).toBe("hello");
  });
});
