import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  detectImageFormat,
  ImageValidationError,
  inspectImage,
  processImageBuffer,
} from "./imageProcess";
import { planImageWidths } from "../../shared/media/imageVariants";

async function makeImage(
  width: number,
  height: number,
  format: "jpeg" | "png" | "webp" | "gif" | "avif" = "jpeg"
) {
  const base = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 30, g: 120, b: 210 },
    },
  });
  if (format === "jpeg") return base.jpeg().toBuffer();
  if (format === "png") return base.png().toBuffer();
  if (format === "webp") return base.webp().toBuffer();
  if (format === "gif") return base.gif().toBuffer();
  return base.avif().toBuffer();
}

function patchPngDimensions(png: Buffer, width: number, height: number): Buffer {
  const out = Buffer.from(png);
  out.writeUInt32BE(width, 16);
  out.writeUInt32BE(height, 20);
  // Recompute the IHDR CRC (type + data = bytes 12..28).
  let crc = 0xffffffff;
  for (let i = 12; i < 29; i += 1) {
    crc ^= out[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 29);
  return out;
}

async function expectValidationError(buffer: Buffer, messagePart: string) {
  await expect(inspectImage(buffer)).rejects.toThrow(ImageValidationError);
  await expect(inspectImage(buffer)).rejects.toThrow(messagePart);
}

describe("detectImageFormat — magic bytes only", () => {
  it("detects jpeg, png, webp and avif", async () => {
    expect(detectImageFormat(await makeImage(16, 16, "jpeg"))).toBe("jpeg");
    expect(detectImageFormat(await makeImage(16, 16, "png"))).toBe("png");
    expect(detectImageFormat(await makeImage(16, 16, "webp"))).toBe("webp");
    expect(detectImageFormat(await makeImage(16, 16, "avif"))).toBe("avif");
  });

  it("detects gif and svg so they can be rejected with friendly messages", async () => {
    expect(detectImageFormat(await makeImage(16, 16, "gif"))).toBe("gif");
    expect(
      detectImageFormat(
        Buffer.from(
          '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        )
      )
    ).toBe("svg");
    expect(detectImageFormat(Buffer.from("plain text"))).toBe("unknown");
  });
});

describe("inspectImage — rejects unsafe inputs", () => {
  it("rejects SVG containing a script even when declared as an image", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    );
    await expectValidationError(svg, "SVG");
  });

  it("rejects GIF with an Arabic message", async () => {
    await expectValidationError(await makeImage(32, 32, "gif"), "GIF");
  });

  it("rejects unsupported and corrupt blobs", async () => {
    await expectValidationError(Buffer.from("hello world"), "نوع الصورة غير مدعوم");
    await expectValidationError(
      Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff]),
        Buffer.from("not a rendered jpeg"),
      ]),
      "تعذر قراءة الصورة"
    );
  });

  it("rejects decompression bombs by dimensions before decoding", async () => {
    const png = patchPngDimensions(
      await makeImage(8, 8, "png"),
      20_000,
      20_000
    );
    await expectValidationError(png, "أبعاد الصورة كبيرة جداً");
    const wide = patchPngDimensions(await makeImage(8, 8, "png"), 13_000, 1);
    await expectValidationError(wide, "أبعاد الصورة كبيرة جداً");
  });

  it("rejects files above the input size limit", async () => {
    const huge = Buffer.alloc(10 * 1024 * 1024 + 1, 1);
    await expectValidationError(huge, "10 ميغابايت");
  });

  it("reports orientation-swapped dimensions for rotated photos", async () => {
    const rotated = await sharp({
      create: {
        width: 300,
        height: 200,
        channels: 3,
        background: { r: 20, g: 30, b: 40 },
      },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const info = await inspectImage(rotated);
    expect(info.width).toBe(300);
    expect(info.height).toBe(200);
    expect(info.orientedWidth).toBe(200);
    expect(info.orientedHeight).toBe(300);
    const processed = await processImageBuffer(rotated);
    expect(processed.height).toBeGreaterThan(processed.width);
  });
});

describe("planImageWidths — standard widths below master + master itself", () => {
  it("matches the agreed ladder rule", () => {
    expect(planImageWidths(2400)).toEqual([320, 640, 960, 1600, 2400]);
    expect(planImageWidths(1600)).toEqual([320, 640, 960, 1600]);
    expect(planImageWidths(800)).toEqual([320, 640, 800]);
    expect(planImageWidths(200)).toEqual([200]);
  });
});

describe("processImageBuffer — sanitized outputs only", () => {
  it("caps the master at 2400px, emits the size plan and a 1200px OG JPEG <=300KB", async () => {
    const input = await makeImage(3000, 2000, "jpeg");
    const processed = await processImageBuffer(input);
    expect(processed.width).toBe(2400);
    expect(processed.height).toBe(1600);
    expect(processed.variants.map(variant => variant.width)).toEqual([
      320, 640, 960, 1600, 2400,
    ]);
    for (const variant of processed.variants) {
      const meta = await sharp(variant.data).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(variant.width);
      expect(variant.data.length).toBe(variant.bytes);
    }
    expect(processed.og.width).toBe(1200);
    expect(processed.og.bytes).toBeLessThanOrEqual(300 * 1024);
    const ogMeta = await sharp(processed.og.data).metadata();
    expect(ogMeta.format).toBe("jpeg");
  });

  it("strips EXIF/GPS from every output and never preserves the original bytes", async () => {
    const withGps = await sharp({
      create: {
        width: 640,
        height: 480,
        channels: 3,
        background: { r: 180, g: 60, b: 30 },
      },
    })
      .jpeg()
      .withExif({
        IFD0: { Make: "TestCam", Model: "TrackerOne" },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLatitude: "40/1 0/1 0/1",
          GPSLongitudeRef: "W",
          GPSLongitude: "3/1 0/1 0/1",
        },
      })
      .toBuffer();
    const inputMeta = await sharp(withGps).metadata();
    expect(inputMeta.exif).toBeDefined();
    expect(inputMeta.exif!.toString("latin1")).toContain("TestCam");
    expect(inputMeta.exif!.includes(Buffer.from("25880400", "hex"))).toBe(true);

    const processed = await processImageBuffer(withGps);
    const outputs = [
      ...processed.variants.map(variant => variant.data),
      processed.og.data,
    ];
    for (const output of outputs) {
      const meta = await sharp(output).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.icc).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
      expect(output.includes(Buffer.from("TestCam", "latin1"))).toBe(false);
      expect(output.includes(Buffer.from("25880400", "hex"))).toBe(false);
    }
    expect(outputs.some(output => output.equals(withGps))).toBe(false);
  });

  it("converts Display P3 ICC input to sRGB while preserving displayed colors", async () => {
    const srgbSource = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 200, g: 50, b: 40 },
      },
    })
      .png()
      .toBuffer();
    // Tag the input as Display P3 (sharp converts the pixel encoding from sRGB
    // to P3 and attaches the P3 profile), then process through the pipeline.
    const p3Input = await sharp(srgbSource)
      .withIccProfile("p3")
      .png()
      .toBuffer();
    const inputMeta = await sharp(p3Input).metadata();
    expect(inputMeta.icc).toBeDefined();

    const processed = await processImageBuffer(p3Input);
    for (const output of [
      ...processed.variants.map(variant => variant.data),
      processed.og.data,
    ]) {
      const meta = await sharp(output).metadata();
      expect(meta.icc).toBeUndefined();
      expect(meta.space).toBe("srgb");
    }
    const master = processed.variants[processed.variants.length - 1];
    const { data } = await sharp(master.data).raw().toBuffer({
      resolveWithObject: true,
    });
    expect(Math.abs(data[0] - 200)).toBeLessThanOrEqual(4);
    expect(Math.abs(data[1] - 50)).toBeLessThanOrEqual(4);
    expect(Math.abs(data[2] - 40)).toBeLessThanOrEqual(4);
  });

  it("re-encodes a JPEG polyglot so trailing script bytes are dropped", async () => {
    const jpeg = await makeImage(320, 240, "jpeg");
    const polyglot = Buffer.concat([
      jpeg,
      Buffer.from("<script>alert('polyglot')</script>"),
    ]);
    const processed = await processImageBuffer(polyglot);
    for (const output of [
      ...processed.variants.map(variant => variant.data),
      processed.og.data,
    ]) {
      expect(output.includes(Buffer.from("<script>"))).toBe(false);
    }
  });
});
