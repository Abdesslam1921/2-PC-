import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { registerStorageProxy } from "./_core/storageProxy";
import {
  LOCAL_STORAGE_ROOT,
  resolveWithinStorageRoot,
  sanitizeStorageKey,
} from "./_core/storagePaths";

describe("sanitizeStorageKey — rejects path traversal and encoding tricks", () => {
  const attacks = [
    "../secret",
    "products/../../package.json",
    "products/..%2f..%2fpackage.json",
    "%2e%2e%2f%2e%2e%2fpackage.json",
    "..%5c..%5cpackage.json",
    "products\\..\\..\\package.json",
    "products/%252e%252e%252fpackage.json",
    "products/%00.png",
    "/etc/passwd",
    "C:\\Windows\\win.ini",
    "",
    ".",
    "..",
    "./products",
  ];

  it.each(attacks)("refuses %j", raw => {
    expect(sanitizeStorageKey(raw)).toBeNull();
  });

  it("keeps a legitimate product image key untouched", () => {
    expect(sanitizeStorageKey("products/42/1700000000000-0.jpg")).toBe(
      "products/42/1700000000000-0.jpg"
    );
  });

  it("keeps unicode and spaced names untouched (Arabic, spaces, parentheses)", () => {
    expect(sanitizeStorageKey("products/42/صورة المنتج (1).png")).toBe(
      "products/42/صورة المنتج (1).png"
    );
    expect(sanitizeStorageKey("generated/1787708106245_b00fc9c4 (1).png")).toBe(
      "generated/1787708106245_b00fc9c4 (1).png"
    );
  });

  it("resolveWithinStorageRoot refuses anything outside the root", () => {
    const root = path.resolve(LOCAL_STORAGE_ROOT);
    expect(resolveWithinStorageRoot("products/42/a.png")).toBe(
      path.join(root, "products", "42", "a.png")
    );
    expect(resolveWithinStorageRoot("../package.json")).toBeNull();
    expect(resolveWithinStorageRoot(path.join("..", "..", "package.json"))).toBeNull();
  });
});

describe("GET /manus-storage/* — real proxy end to end", () => {
  const server = express();
  registerStorageProxy(server);
  let listener: http.Server;
  let port = 0;

  const legitRelKey = "products/99/legit-storage-probe.png";
  const legitAbsPath = path.join(LOCAL_STORAGE_ROOT, legitRelKey);
  const legitBody = "LEGIT-IMAGE-BYTES";

  // A sentinel that must never leak through any traversal attempt.
  const packageSentinel = "abdou-store";

  beforeAll(async () => {
    await fs.promises.mkdir(path.dirname(legitAbsPath), { recursive: true });
    await fs.promises.writeFile(legitAbsPath, legitBody);
    await new Promise<void>(resolve => {
      listener = server.listen(0, () => {
        const address = listener.address();
        port = typeof address === "object" && address ? address.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>(resolve => listener.close(() => resolve()));
    await fs.promises.rm(legitAbsPath, { force: true });
  });

  function rawGet(rawPath: string): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const req = http.get({ host: "127.0.0.1", port, path: rawPath }, res => {
        let body = "";
        res.on("data", chunk => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
      });
      req.on("error", reject);
    });
  }

  it("serves a legitimate product image", async () => {
    const res = await rawGet(`/manus-storage/${legitRelKey}`);
    expect(res.status).toBe(200);
    expect(res.body).toContain(legitBody);
  });

  it.each([
    "/manus-storage/products/..%2f..%2fpackage.json",
    "/manus-storage/%2e%2e%2f%2e%2e%2fpackage.json",
    "/manus-storage/..%5c..%5cpackage.json",
    "/manus-storage/products/%252e%252e%252f%252e%252e%252fpackage.json",
    "/manus-storage/products/%00.png",
    "/manus-storage/%2fetc%2fpasswd",
  ])("rejects traversal %s with no file content", async rawPath => {
    const res = await rawGet(rawPath);
    expect([400, 404]).toContain(res.status);
    expect(res.body).not.toContain(packageSentinel);
  });
});

describe("GET /manus-storage/* — real files already on disk keep serving", () => {
  const server = express();
  registerStorageProxy(server);
  let listener: http.Server;
  let port = 0;

  beforeAll(async () => {
    await new Promise<void>(resolve => {
      listener = server.listen(0, () => {
        const address = listener.address();
        port = typeof address === "object" && address ? address.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>(resolve => listener.close(() => resolve()));
  });

  function rawGetBuffer(
    rawPath: string
  ): Promise<{ status: number; buffer: Buffer }> {
    return new Promise((resolve, reject) => {
      const req = http.get({ host: "127.0.0.1", port, path: rawPath }, res => {
        const chunks: Buffer[] = [];
        res.on("data", chunk => chunks.push(Buffer.from(chunk)));
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, buffer: Buffer.concat(chunks) })
        );
      });
      req.on("error", reject);
    });
  }

  // Enumerate the real files already under file_storage, prioritising names
  // with spaces / non-ASCII characters so the sanitizer is tested against the
  // actual directory contents (not a synthetic single fixture).
  const realFiles = (() => {
    if (!fs.existsSync(LOCAL_STORAGE_ROOT)) return [] as string[];
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else out.push(path.relative(LOCAL_STORAGE_ROOT, full).split(path.sep).join("/"));
      }
    };
    walk(LOCAL_STORAGE_ROOT);
    // Paid digital files under `digital-products/` are intentionally NOT served
    // by the public proxy (they go through the token-gated download flow), so
    // they are excluded from the "every real file must serve" sampling below.
    const publicFiles = out.filter(key => !key.startsWith("digital-products/"));
    const interesting = publicFiles.filter(
      k => /[^\x00-\x7F]/.test(k) || k.includes(" ")
    );
    const rest = publicFiles.filter(k => !interesting.includes(k));
    return [...interesting, ...rest].slice(0, 25);
  })();

  const realProtectedFiles = (() => {
    if (!fs.existsSync(LOCAL_STORAGE_ROOT)) return [] as string[];
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else out.push(path.relative(LOCAL_STORAGE_ROOT, full).split(path.sep).join("/"));
      }
    };
    walk(LOCAL_STORAGE_ROOT);
    return out.filter(key => key.startsWith("digital-products/"));
  })();

  it.skipIf(realProtectedFiles.length === 0)(
    "refuses every real paid file through the public proxy",
    async () => {
      for (const relKey of realProtectedFiles) {
        const url =
          "/manus-storage/" + relKey.split("/").map(encodeURIComponent).join("/");
        const res = await rawGetBuffer(url);
        expect(res.status, `status for ${relKey}`).toBe(404);
        expect(res.buffer.toString("utf8"), `leak for ${relKey}`).toBe(
          "Not found"
        );
      }
    }
  );

  it.skipIf(realFiles.length === 0)(
    "serves every sampled real file with its exact bytes",
    async () => {
      expect(realFiles.length).toBeGreaterThan(0);
      for (const relKey of realFiles) {
        const bytes = fs.readFileSync(path.join(LOCAL_STORAGE_ROOT, relKey));
        const url =
          "/manus-storage/" +
          relKey.split("/").map(encodeURIComponent).join("/");
        const res = await rawGetBuffer(url);
        expect(res.status, `status for ${relKey}`).toBe(200);
        expect(res.buffer.equals(bytes), `bytes for ${relKey}`).toBe(true);
      }
    }
  );

  it.skipIf(!realFiles.some(k => k.includes(" ") || /[^\x00-\x7F]/.test(k)))(
    "serves a real file whose name has a space or non-ASCII characters",
    async () => {
      const relKey = realFiles.find(
        k => k.includes(" ") || /[^\x00-\x7F]/.test(k)
      )!;
      const bytes = fs.readFileSync(path.join(LOCAL_STORAGE_ROOT, relKey));
      const url =
        "/manus-storage/" + relKey.split("/").map(encodeURIComponent).join("/");
      const res = await rawGetBuffer(url);
      expect(res.status).toBe(200);
      expect(res.buffer.equals(bytes)).toBe(true);
    }
  );

  it("serves an Arabic-named file end to end", async () => {
    const relKey = "products/42/صورة-اختبار عربية.png";
    const absPath = path.join(LOCAL_STORAGE_ROOT, relKey);
    const bytes = Buffer.from("ARABIC-NAME-BYTES");
    await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
    await fs.promises.writeFile(absPath, bytes);
    try {
      const url =
        "/manus-storage/" + relKey.split("/").map(encodeURIComponent).join("/");
      const res = await rawGetBuffer(url);
      expect(res.status).toBe(200);
      expect(res.buffer.equals(bytes)).toBe(true);
    } finally {
      await fs.promises.rm(absPath, { force: true });
    }
  });
});

describe("GET /manus-storage/* — safe content-type, nosniff and download policy", () => {
  const server = express();
  registerStorageProxy(server);
  let listener: http.Server;
  let port = 0;
  const fixtures = [
    "audit-safe.html",
    "audit-safe.svg",
    "audit-safe.js",
    "audit-safe.xml",
    "audit-safe.jpg",
    "audit-safe.jpeg",
    "audit-safe.png",
    "audit-safe.webp",
    "audit-safe.avif",
    "audit-safe.pdf",
    "audit-safe.mp4",
    "audit-safe.webm",
  ];

  beforeAll(async () => {
    for (const name of fixtures) {
      const abs = path.join(LOCAL_STORAGE_ROOT, name);
      await fs.promises.mkdir(path.dirname(abs), { recursive: true });
      await fs.promises.writeFile(abs, `<probe>${name}`);
    }
    await new Promise<void>(resolve => {
      listener = server.listen(0, () => {
        const address = listener.address();
        port = typeof address === "object" && address ? address.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>(resolve => listener.close(() => resolve()));
    for (const name of fixtures) {
      await fs.promises.rm(path.join(LOCAL_STORAGE_ROOT, name), { force: true });
    }
  });

  function getWithHeaders(rawPath: string): Promise<{
    status: number;
    headers: http.IncomingHttpHeaders;
    body: string;
  }> {
    return new Promise((resolve, reject) => {
      http
        .get({ host: "127.0.0.1", port, path: rawPath }, res => {
          let body = "";
          res.on("data", chunk => (body += chunk));
          res.on("end", () =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              body,
            })
          );
        })
        .on("error", reject);
    });
  }

  it.each(["html", "svg", "js", "xml"])(
    "never serves .%s inline: attachment + sandbox + octet-stream + nosniff",
    async ext => {
      const res = await getWithHeaders(`/manus-storage/audit-safe.${ext}`);
      expect(res.status).toBe(200);
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["content-type"]).toBe("application/octet-stream");
      expect(String(res.headers["content-disposition"])).toMatch(/^attachment;/);
      expect(res.headers["content-security-policy"]).toBe("sandbox");
    }
  );

  it.each([
    ["jpg", "image/jpeg"],
    ["jpeg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
    ["avif", "image/avif"],
    ["pdf", "application/pdf"],
    ["mp4", "video/mp4"],
    ["webm", "video/webm"],
  ])("serves .%s with allowlisted inline type and nosniff", async (ext, type) => {
    const res = await getWithHeaders(`/manus-storage/audit-safe.${ext}`);
    expect(res.status).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-type"]).toBe(type);
    expect(res.headers["content-disposition"]).toBeUndefined();
    expect(res.headers["content-security-policy"]).toBeUndefined();
  });

  it("sets nosniff on error responses too", async () => {
    const invalid = await getWithHeaders("/manus-storage/%2e%2e%2fpackage.json");
    expect([400, 404]).toContain(invalid.status);
    expect(invalid.headers["x-content-type-options"]).toBe("nosniff");
    const missing = await getWithHeaders("/manus-storage/products/404/missing.png");
    expect(missing.status).toBe(404);
    expect(missing.headers["x-content-type-options"]).toBe("nosniff");
  });

  function requestWithHeaders(
    method: string,
    rawPath: string,
    headers: Record<string, string> = {}
  ): Promise<{
    status: number;
    headers: http.IncomingHttpHeaders;
    body: Buffer;
  }> {
    return new Promise((resolve, reject) => {
      const req = http.request(
        { host: "127.0.0.1", port, path: rawPath, method, headers },
        res => {
          const chunks: Buffer[] = [];
          res.on("data", chunk => chunks.push(Buffer.from(chunk)));
          res.on("end", () =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              body: Buffer.concat(chunks),
            })
          );
        }
      );
      req.on("error", reject);
      req.end();
    });
  }

  it("supports Content-Length, HEAD, ETag/Last-Modified, 304 and Range 206 for video", async () => {
    const key = "whatsapp-media/7/order-99/range-probe.mp4";
    const abs = path.join(LOCAL_STORAGE_ROOT, key);
    const content = Buffer.from(
      "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ..........................."
    );
    await fs.promises.mkdir(path.dirname(abs), { recursive: true });
    await fs.promises.writeFile(abs, content);
    try {
      const full = await requestWithHeaders("GET", `/manus-storage/${key}`);
      expect(full.status).toBe(200);
      expect(full.headers["content-type"]).toBe("video/mp4");
      expect(full.headers["x-content-type-options"]).toBe("nosniff");
      expect(full.headers["accept-ranges"]).toBe("bytes");
      expect(full.headers["content-length"]).toBe(String(content.length));
      expect(full.headers.etag).toBeTruthy();
      expect(full.headers["last-modified"]).toBeTruthy();
      expect(full.headers["content-disposition"]).toBeUndefined();
      expect(full.body.equals(content)).toBe(true);

      const head = await requestWithHeaders("HEAD", `/manus-storage/${key}`);
      expect(head.status).toBe(200);
      expect(head.headers["content-length"]).toBe(String(content.length));
      expect(head.headers["content-type"]).toBe("video/mp4");
      expect(head.headers["x-content-type-options"]).toBe("nosniff");
      expect(head.body.length).toBe(0);

      const partial = await requestWithHeaders(
        "GET",
        `/manus-storage/${key}`,
        { Range: "bytes=10-19" }
      );
      expect(partial.status).toBe(206);
      expect(partial.headers["content-range"]).toBe(
        `bytes 10-19/${content.length}`
      );
      expect(partial.headers["content-length"]).toBe("10");
      expect(partial.headers["content-type"]).toBe("video/mp4");
      expect(partial.headers["x-content-type-options"]).toBe("nosniff");
      expect(partial.body.toString()).toBe(content.subarray(10, 20).toString());

      const notModified = await requestWithHeaders(
        "GET",
        `/manus-storage/${key}`,
        { "If-None-Match": String(full.headers.etag) }
      );
      expect(notModified.status).toBe(304);
      expect(notModified.body.length).toBe(0);

      const byDate = await requestWithHeaders(
        "GET",
        `/manus-storage/${key}`,
        { "If-Modified-Since": String(full.headers["last-modified"]) }
      );
      expect(byDate.status).toBe(304);

      const webm = await requestWithHeaders(
        "GET",
        "/manus-storage/audit-safe.webm"
      );
      expect(webm.headers["content-type"]).toBe("video/webm");
      expect(webm.headers["accept-ranges"]).toBe("bytes");
    } finally {
      await fs.promises.rm(abs, { force: true });
    }
  });

  it("still serves dangerous extensions as attachment with the sendFile path", async () => {
    const html = await requestWithHeaders(
      "GET",
      "/manus-storage/audit-safe.html",
      { Range: "bytes=0-3" }
    );
    expect(html.headers["content-type"]).toBe("application/octet-stream");
    expect(String(html.headers["content-disposition"])).toMatch(/^attachment;/);
    expect(html.headers["content-security-policy"]).toBe("sandbox");
    expect(html.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("marks only uniquely-named pipeline variants as immutable", async () => {
    const uniqueKey =
      "products/42/abc-img-a1b2c3d4-e5f6a7-w640.webp";
    const ogKey =
      "storefront/7/abc-img-a1b2c3d4-e5f6a7-og-1200.jpg";
    const genericKey = "products/42/old-image_w1.jpg";
    for (const key of [uniqueKey, ogKey, genericKey]) {
      const abs = path.join(LOCAL_STORAGE_ROOT, key);
      await fs.promises.mkdir(path.dirname(abs), { recursive: true });
      await fs.promises.writeFile(abs, "probe");
    }
    try {
      const unique = await getWithHeaders(`/manus-storage/${uniqueKey}`);
      expect(unique.headers["cache-control"]).toBe(
        "public, max-age=31536000, immutable"
      );
      const og = await getWithHeaders(`/manus-storage/${ogKey}`);
      expect(og.headers["cache-control"]).toBe(
        "public, max-age=31536000, immutable"
      );
      const generic = await getWithHeaders(`/manus-storage/${genericKey}`);
      expect(generic.headers["cache-control"]).toBe("public, max-age=0");
    } finally {
      for (const key of [uniqueKey, ogKey, genericKey]) {
        await fs.promises.rm(path.join(LOCAL_STORAGE_ROOT, key), {
          force: true,
        });
      }
    }
  });
});

