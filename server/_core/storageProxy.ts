import type { Express, Request, Response } from "express";
import { Readable } from "stream";
import { ENV } from "./env";
import fs from "fs";
import {
  resolveWithinStorageRoot,
  sanitizeStorageKey,
} from "./storagePaths";
import { isProtectedStorageKey } from "./mediaSignature";
import { isImmutableImageVariantKey } from "../../shared/media/imageVariants";

const INLINE_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  pdf: "application/pdf",
};

function extensionOf(key: string): string {
  const name = key.slice(key.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  if (dot === -1 || dot === name.length - 1) return "";
  return name.slice(dot + 1).toLowerCase();
}

function inlineContentType(key: string): string | null {
  return INLINE_CONTENT_TYPES[extensionOf(key)] ?? null;
}

function safeDownloadName(key: string): string {
  const name = key.slice(key.lastIndexOf("/") + 1) || "file";
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "file";
}

function applySecurityHeaders(res: Response, key: string) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  const inlineType = inlineContentType(key);
  if (inlineType) {
    res.setHeader("Content-Type", inlineType);
    if (!res.getHeader("Content-Disposition")) {
      res.removeHeader("Content-Disposition");
    }
    res.removeHeader("Content-Security-Policy");
  } else {
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeDownloadName(key)}"`
    );
    res.setHeader("Content-Security-Policy", "sandbox");
  }
  res.setHeader(
    "Cache-Control",
    isImmutableImageVariantKey(key)
      ? "public, max-age=31536000, immutable"
      : "public, max-age=0"
  );
}

function serveLocalFile(req: Request, res: Response, absPath: string, key: string) {
  const stat = fs.statSync(absPath);
  res.status(200);
  applySecurityHeaders(res, key);
  res.setHeader("Content-Length", String(stat.size));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  const stream = fs.createReadStream(absPath);
  stream.on("error", () => {
    if (!res.headersSent) res.status(502).end("Storage error");
    else res.end();
  });
  stream.pipe(res);
}

async function serveForgeObject(key: string, res: Response) {
  const forgeUrl = new URL(
    "v1/storage/presign/get",
    ENV.forgeApiUrl!.replace(/\/+$/, "") + "/"
  );
  forgeUrl.searchParams.set("path", key);
  const forgeResp = await fetch(forgeUrl, {
    headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
  });
  if (!forgeResp.ok) {
    res.status(502).send("Storage error");
    return;
  }
  const { url } = (await forgeResp.json()) as { url?: string };
  if (!url) {
    res.status(502).send("Storage error");
    return;
  }
  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) {
    res.status(502).send("Storage error");
    return;
  }
  // Stream through this app so the allowlisted Content-Type / attachment /
  // nosniff policy applies in Forge mode too (never inline HTML/SVG).
  res.status(200);
  applySecurityHeaders(res, key);
  const length = upstream.headers.get("content-length");
  if (length) res.setHeader("Content-Length", length);
  const nodeStream = Readable.fromWeb(upstream.body as any);
  nodeStream.on("error", () => {
    if (!res.headersSent) res.status(502).end("Storage error");
    else res.end();
  });
  nodeStream.pipe(res);
}

export function registerStorageProxy(app: Express) {
  app.get("/manus-storage/*", async (req, res) => {
    // Baseline security header on every response, including errors/redirects.
    res.setHeader("X-Content-Type-Options", "nosniff");
    const rawKey = (req.params as Record<string, string>)[0] ?? "";
    // Reject path traversal / abs paths / over-encoding BEFORE touching disk.
    const key = sanitizeStorageKey(rawKey);
    if (!key) return res.status(400).send("Invalid key");

    // Paid digital files are never public: they are served only through the
    // token-gated /api/downloads/:token → /api/media flow. Answer 404 (not 403)
    // so the public proxy does not confirm that such a key exists.
    if (isProtectedStorageKey(key)) return res.status(404).send("Not found");

    // Legacy keys were stored under products/1/... — keep those working, but
    // every candidate is re-resolved inside the storage root.
    const candidateRelKeys = [
      key,
      key.replace("/1/", "/"),
      key.replace("products/1/", "products/"),
    ];
    for (const relKey of candidateRelKeys) {
      const absPath = resolveWithinStorageRoot(relKey);
      if (!absPath) continue;
      if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
        return serveLocalFile(req, res, absPath, relKey);
      }
    }

    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      return res.status(404).send("Not found: " + key);
    }

    try {
      return await serveForgeObject(key, res);
    } catch {
      return res.status(502).send("Storage error");
    }
  });
}
