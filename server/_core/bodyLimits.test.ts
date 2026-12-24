import express from "express";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_BODY_LIMIT_BYTES,
  PRODUCT_CREATE_BODY_LIMIT_BYTES,
  STOREFRONT_UPLOAD_BODY_LIMIT_BYTES,
  bodyLimitErrorHandler,
  createBodyLimitMiddleware,
  parseTrpcProcedureNames,
  resolveUploadBodyLimit,
} from "./bodyLimits";

const servers: Server[] = [];

async function startTestApp(options: {
  authenticate?: (req: express.Request) => Promise<boolean> | boolean;
  echoLimit?: boolean;
}) {
  const app = express();
  app.use(createBodyLimitMiddleware({ authenticate: options.authenticate }));
  app.use(bodyLimitErrorHandler);
  app.post("/api/trpc/:procedure", (req, res) => {
    const body = req.body as { json?: { padding?: string } } | undefined;
    res.json({
      ok: true,
      paddingLength: body?.json?.padding?.length ?? 0,
    });
  });
  app.post("/upload-route", (req, res) => {
    res.json({ ok: true });
  });
  const server = createServer(app);
  servers.push(server);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, server };
}

function postJson(url: string, body: string) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

afterEach(async () => {
  while (servers.length) {
    const server = servers.pop()!;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

describe("bodyLimits — route resolution", () => {
  it("maps only the known upload procedures to larger limits", () => {
    expect(
      resolveUploadBodyLimit({
        method: "POST",
        path: "/api/trpc/products.create",
      })
    ).toBe(PRODUCT_CREATE_BODY_LIMIT_BYTES);
    expect(
      resolveUploadBodyLimit({
        method: "POST",
        path: "/api/trpc/storefront.uploadAsset",
      })
    ).toBe(STOREFRONT_UPLOAD_BODY_LIMIT_BYTES);
    expect(
      resolveUploadBodyLimit({
        method: "POST",
        path: "/api/trpc/products.create,orders.list",
      })
    ).toBe(PRODUCT_CREATE_BODY_LIMIT_BYTES);
    expect(
      resolveUploadBodyLimit({
        method: "POST",
        path: "/api/trpc/storefront.uploadAsset,products.create",
      })
    ).toBe(PRODUCT_CREATE_BODY_LIMIT_BYTES);
    expect(
      resolveUploadBodyLimit({
        method: "POST",
        path: "/api/trpc/orders.createCod",
      })
    ).toBeNull();
    expect(
      resolveUploadBodyLimit({
        method: "GET",
        path: "/api/trpc/products.create",
      })
    ).toBeNull();
  });

  it("parses encoded procedure names in a batch path", () => {
    expect(
      parseTrpcProcedureNames(
        "/api/trpc/storefront.uploadAsset%2Cproducts.create?batch=1"
      )
    ).toEqual(["storefront.uploadAsset", "products.create"]);
  });
});

describe("bodyLimits — HTTP enforcement", () => {
  it("defaults public JSON requests to a 1MB cap and returns 413 above it", async () => {
    const { baseUrl } = await startTestApp({ authenticate: () => true });
    const small = await postJson(
      `${baseUrl}/api/trpc/orders.createCod`,
      JSON.stringify({ json: { padding: "a".repeat(1024) } })
    );
    expect(small.status).toBe(200);

    const oversized = await postJson(
      `${baseUrl}/api/trpc/orders.createCod`,
      JSON.stringify({ json: { padding: "a".repeat(DEFAULT_BODY_LIMIT_BYTES + 1) } })
    );
    expect(oversized.status).toBe(413);
    await expect(oversized.json()).resolves.toMatchObject({
      error: expect.any(String),
    });
  });

  it("rejects unauthenticated upload requests before parsing even when small", async () => {
    const authenticate = vi.fn(async () => false);
    const { baseUrl } = await startTestApp({ authenticate });
    const response = await postJson(
      `${baseUrl}/api/trpc/storefront.uploadAsset`,
      JSON.stringify({ json: { fileName: "a.png", dataUrl: "data:image/png;base64,AA==" } })
    );
    expect(response.status).toBe(401);
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it("accepts an authenticated storefront upload above 1MB within its route limit", async () => {
    const { baseUrl } = await startTestApp({ authenticate: () => true });
    const payload = "a".repeat(2 * 1024 * 1024);
    const response = await postJson(
      `${baseUrl}/api/trpc/storefront.uploadAsset`,
      JSON.stringify({ json: { padding: payload } })
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      paddingLength: payload.length,
    });
  });

  it("accepts authenticated products.create payloads above the default cap", async () => {
    const { baseUrl } = await startTestApp({ authenticate: () => true });
    const payload = "b".repeat(3 * 1024 * 1024);
    const response = await postJson(
      `${baseUrl}/api/trpc/products.create`,
      JSON.stringify({ json: { padding: payload } })
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      paddingLength: payload.length,
    });
  });

  it("rejects an authenticated upload above its own route limit", async () => {
    const { baseUrl } = await startTestApp({ authenticate: () => true });
    const response = await postJson(
      `${baseUrl}/api/trpc/storefront.uploadAsset`,
      JSON.stringify({
        json: { padding: "c".repeat(STOREFRONT_UPLOAD_BODY_LIMIT_BYTES + 1024) },
      })
    );
    expect(response.status).toBe(413);
  });

  it("keeps urlencoded bodies under the default cap", async () => {
    const { baseUrl } = await startTestApp({ authenticate: () => true });
    const response = await fetch(`${baseUrl}/upload-route`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: `padding=${"d".repeat(DEFAULT_BODY_LIMIT_BYTES + 1024)}`,
    });
    expect(response.status).toBe(413);
  });
});
