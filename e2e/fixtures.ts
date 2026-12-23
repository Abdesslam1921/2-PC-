import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ensureArtifactsDir } from "./config";

export type HeavyFixtures = {
  heavyPngPath: string;
  heavyPngBytes: number;
  gpsJpegPath: string;
  gpsJpegBytes: number;
  gpsJpegBuffer: Buffer;
};

export function createHeavyPngBuffer() {
  const width = 930;
  const height = 900;
  const raw = crypto.randomBytes(width * height * 3);
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
}

export async function createGpsJpegBuffer() {
  const width = 930;
  const height = 900;
  const raw = crypto.randomBytes(width * height * 3);
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 92 })
    .withExif({
      IFD0: { Make: "E2EGeoCam", Model: "GPSProbe" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "36/1 45/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "3/1 3/1 0/1",
      },
    })
    .toBuffer();
}

export async function buildHeavyFixtures(): Promise<HeavyFixtures> {
  const dir = ensureArtifactsDir("fixtures");
  const heavyPngPath = path.join(dir, "heavy-2.4mb.png");
  const gpsJpegPath = path.join(dir, "gps-exif.jpg");
  const png = await createHeavyPngBuffer();
  const jpeg = await createGpsJpegBuffer();
  fs.writeFileSync(heavyPngPath, png);
  fs.writeFileSync(gpsJpegPath, jpeg);
  const meta = await sharp(jpeg).metadata();
  if (!meta.exif || meta.exif.length === 0) {
    throw new Error("GPS fixture has no EXIF block.");
  }
  return {
    heavyPngPath,
    heavyPngBytes: png.length,
    gpsJpegPath,
    gpsJpegBytes: jpeg.length,
    gpsJpegBuffer: jpeg,
  };
}

export async function inspectStoredImage(filePath: string) {
  const buffer = fs.readFileSync(filePath);
  const meta = await sharp(buffer).metadata();
  const text = buffer.toString("latin1");
  return {
    bytes: buffer.length,
    format: meta.format,
    hasExif: Boolean(meta.exif && meta.exif.length > 0),
    hasGpsMarker:
      /GPSLatitude|GPSLongitude|E2EGeoCam|GPSProbe/.test(text) ||
      buffer.includes(Buffer.from("EXIF")),
    width: meta.width ?? 0,
    height: meta.height ?? 0,
  };
}

export function pathForKey(storageKey: string) {
  return path.join(process.cwd(), "file_storage", storageKey);
}
