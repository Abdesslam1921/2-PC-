import { describe, expect, it } from "vitest";
import type { Request } from "express";
import {
  STORE_HOST_META_NAME,
  injectStoreHostMeta,
  isStoreSubdomainRequest,
} from "./storeHostHtml";

function req(host: string) {
  return { headers: { host } } as unknown as Request;
}

const html = "<html><head><title>x</title></head><body></body></html>";

describe("store host meta injection", () => {
  it("detects store subdomains only", () => {
    expect(isStoreSubdomainRequest(req("shop.abdou-store.com"))).toBe(true);
    expect(isStoreSubdomainRequest(req("abdou-store.com"))).toBe(false);
    expect(isStoreSubdomainRequest(req("localhost:3000"))).toBe(false);
  });

  it("injects the correct host marker", () => {
    const storeHtml = injectStoreHostMeta(
      req("shop.abdou-store.com"),
      html
    );
    expect(storeHtml).toContain(
      `<meta name="${STORE_HOST_META_NAME}" content="store">`
    );
    const mainHtml = injectStoreHostMeta(req("abdou-store.com"), html);
    expect(mainHtml).toContain(
      `<meta name="${STORE_HOST_META_NAME}" content="main">`
    );
  });

  it("replaces an existing marker without duplicating it", () => {
    const once = injectStoreHostMeta(req("abdou-store.com"), html);
    const twice = injectStoreHostMeta(req("shop.abdou-store.com"), once);
    expect(twice.match(new RegExp(STORE_HOST_META_NAME, "g"))).toHaveLength(1);
    expect(twice).toContain('content="store"');
  });
});
