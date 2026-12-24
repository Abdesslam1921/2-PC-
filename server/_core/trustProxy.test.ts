import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { applyTrustProxy, resolveTrustProxy } from "./trustProxy";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      server =>
        new Promise<void>(resolve => {
          server.close(() => resolve());
        })
    )
  );
});

async function startApp(env: Record<string, string | undefined>) {
  const app = express();
  applyTrustProxy(app, env);
  app.get("/ip", (req, res) => {
    res.json({ ip: req.ip, trustProxy: app.get("trust proxy") });
  });
  const server = createServer(app);
  servers.push(server);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no address");
  return `http://127.0.0.1:${address.port}/ip`;
}

async function requestIp(url: string, forwardedFor: string) {
  const response = await fetch(url, {
    headers: { "X-Forwarded-For": forwardedFor },
  });
  return (await response.json()) as { ip: string; trustProxy: unknown };
}

describe("trust proxy configuration", () => {
  it("is disabled by default when TRUST_PROXY is unset or empty", () => {
    expect(resolveTrustProxy({})).toBe(false);
    expect(resolveTrustProxy({ TRUST_PROXY: "" })).toBe(false);
    expect(resolveTrustProxy({ TRUST_PROXY: "   " })).toBe(false);
  });

  it("accepts explicit off values and fails closed for invalid input", () => {
    for (const value of ["0", "false", "OFF", "no", "-1", "abc", "loopback;evil"]) {
      expect(resolveTrustProxy({ TRUST_PROXY: value })).toBe(false);
    }
  });

  it("parses hop counts, presets, true, and subnet lists", () => {
    expect(resolveTrustProxy({ TRUST_PROXY: "1" })).toBe(1);
    expect(resolveTrustProxy({ TRUST_PROXY: " 2 " })).toBe(2);
    expect(resolveTrustProxy({ TRUST_PROXY: "true" })).toBe(true);
    expect(resolveTrustProxy({ TRUST_PROXY: "loopback" })).toBe("loopback");
    expect(resolveTrustProxy({ TRUST_PROXY: "linklocal" })).toBe("linklocal");
    expect(resolveTrustProxy({ TRUST_PROXY: "uniquelocal" })).toBe("uniquelocal");
    expect(
      resolveTrustProxy({ TRUST_PROXY: "127.0.0.1, 10.0.0.0/8" })
    ).toBe("127.0.0.1, 10.0.0.0/8");
  });

  it("ignores X-Forwarded-For when disabled (default)", async () => {
    const url = await startApp({});
    const result = await requestIp(url, "203.0.113.7");
    expect(result.trustProxy).toBe(false);
    expect(result.ip).not.toBe("203.0.113.7");
    expect(["127.0.0.1", "::1", "::ffff:127.0.0.1"]).toContain(result.ip);
  });

  it("honours one trusted proxy hop when TRUST_PROXY=1", async () => {
    const url = await startApp({ TRUST_PROXY: "1" });
    const result = await requestIp(url, "203.0.113.7");
    expect(result.trustProxy).toBe(1);
    expect(result.ip).toBe("203.0.113.7");
  });

  it("wires applyTrustProxy into the server entrypoint", () => {
    const source = readFileSync("server/_core/index.ts", "utf8");
    expect(source).toContain("applyTrustProxy(app)");
  });
});
