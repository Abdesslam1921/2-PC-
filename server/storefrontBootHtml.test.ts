import { describe, expect, it, vi } from "vitest";
import {
  BOOT_PRODUCT_SCRIPT_ID,
  LCP_IMAGE_SIZES,
  LCP_PRELOAD_LINK_ID,
  applyProductBootToHtml,
  escapeJsonForHtml,
  injectProductBootHtml,
  injectProductImagePreloadHtml,
  stripProductBootTag,
} from "./storefrontBootHtml";

const html =
  '<!doctype html><html lang="ar" dir="rtl"><head><title>x</title></head><body><div id="root"></div></body></html>';

const req = (path: string, method = "GET") =>
  ({ method, url: path, originalUrl: path }) as any;

function bootPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 5,
    storeId: 7,
    title: "حقيبة",
    description: "",
    productKind: "physical",
    status: "active",
    price: "2500.00",
    compareAtPrice: null,
    inventory: 3,
    trackInventory: true,
    continueSelling: false,
    costPerItem: "SECRET-COST",
    digitalFileStorageKey: "SECRET-KEY",
    digitalFileUrl: "/manus-storage/SECRET-FILE",
    images: [
      {
        id: 1,
        productId: 5,
        url: "/manus-storage/products/7/a-w640.webp",
        altText: "حقيبة",
        position: 0,
      },
    ],
    variants: [],
    offers: [],
    ...overrides,
  };
}

function extractBootJson(htmlOutput: string) {
  const match = htmlOutput.match(
    new RegExp(
      `<script[^>]*id="${BOOT_PRODUCT_SCRIPT_ID}"[^>]*>([\\s\\S]*?)<\\/script>`
    )
  );
  if (!match) throw new Error("boot payload missing");
  return JSON.parse(match[1]);
}

describe("product boot HTML injection", () => {
  it("escapes HTML-breaking characters and round-trips safely", () => {
    const title = 'x </script><script>alert("xss")</script> & <!-- \u2028\u2029';
    const escaped = escapeJsonForHtml(JSON.stringify({ title }));
    expect(escaped).not.toContain("</script>");
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).not.toContain("&");
    expect(escaped).not.toContain("\u2028");
    expect(JSON.parse(escaped).title).toBe(title);
  });

  it("injects an escaped public product payload before </body>", async () => {
    const product = bootPayload({
      title: "حقيبة </script><script>alert(1)</script> & خصم",
    });
    const resolve = vi.fn(async () => product);
    const out = await applyProductBootToHtml(
      req("/p/5"),
      html,
      { id: 7, name: "Store" },
      { resolveProduct: resolve as any }
    );
    expect(resolve).toHaveBeenCalledWith(5, 7);
    expect(out).toContain(`<script id="${BOOT_PRODUCT_SCRIPT_ID}" type="application/json">`);
    expect(out.match(/id="sf-boot-product"/g)).toHaveLength(1);
    expect(out).not.toContain("<script>alert");
    expect(out).not.toContain("SECRET-COST");
    expect(out).not.toContain("SECRET-KEY");
    expect(out).not.toContain("SECRET-FILE");
    const parsed = extractBootJson(out);
    expect(parsed.id).toBe(5);
    expect(parsed.storeId).toBe(7);
    expect(parsed.title).toBe(product.title);
    expect(parsed.images).toHaveLength(1);
    expect(out.indexOf(`id="${BOOT_PRODUCT_SCRIPT_ID}"`)).toBeGreaterThan(
      out.indexOf('<div id="root"></div>')
    );
    expect(out.endsWith("</body></html>")).toBe(true);
  });

  it("is idempotent and supports a sanitized CSP nonce", () => {
    const product = bootPayload();
    const once = injectProductBootHtml(html, product, { nonce: "abc12345" });
    const twice = injectProductBootHtml(once, product, { nonce: "abc12345" });
    expect(twice.match(/id="sf-boot-product"/g)).toHaveLength(1);
    expect(twice).toContain('nonce="abc12345"');
    expect(stripProductBootTag(twice)).not.toContain("sf-boot-product");
    const unsafe = injectProductBootHtml(html, product, {
      nonce: '"><script>alert(1)</script>',
    });
    expect(unsafe).not.toContain("alert(1)");
  });

  it("refuses cross-store products, wrong paths, non-GET methods and missing stores", async () => {
    const otherStoreProduct = bootPayload({ storeId: 8 });
    const cross = await applyProductBootToHtml(
      req("/p/5"),
      html,
      { id: 7, name: "Store" },
      { resolveProduct: async () => otherStoreProduct as any }
    );
    expect(cross).toBe(html);

    const wrongPath = await applyProductBootToHtml(
      req("/dashboard"),
      html,
      { id: 7, name: "Store" },
      { resolveProduct: async () => bootPayload() as any }
    );
    expect(wrongPath).toBe(html);

    const post = await applyProductBootToHtml(
      req("/p/5", "POST"),
      html,
      { id: 7, name: "Store" },
      { resolveProduct: async () => bootPayload() as any }
    );
    expect(post).toBe(html);

    const noStore = await applyProductBootToHtml(
      req("/p/5"),
      html,
      null,
      { resolveProduct: async () => bootPayload() as any }
    );
    expect(noStore).toBe(html);
  });

  it("preloads the LCP image in <head> with matching srcset and sizes", async () => {
    const out = await applyProductBootToHtml(
      req("/p/5"),
      html,
      { id: 7, name: "Store" },
      { resolveProduct: async () => bootPayload() as any }
    );
    const link = out.match(
      new RegExp(`<link[^>]*id="${LCP_PRELOAD_LINK_ID}"[^>]*>`)
    )?.[0];
    expect(link).toBeTruthy();
    expect(link).toContain('rel="preload"');
    expect(link).toContain('as="image"');
    expect(link).toContain('href="/manus-storage/products/7/a-w640.webp"');
    expect(link).toContain(
      'imagesrcset="/manus-storage/products/7/a-w320.webp 320w, /manus-storage/products/7/a-w640.webp 640w"'
    );
    expect(link).toContain(`imagesizes="${LCP_IMAGE_SIZES}"`);
    expect(out.indexOf(LCP_PRELOAD_LINK_ID)).toBeLessThan(out.indexOf("</head>"));
    expect(out.match(new RegExp(`id="${LCP_PRELOAD_LINK_ID}"`, "g"))).toHaveLength(
      1
    );
  });

  it("escapes/strips unsafe preload URLs and stays idempotent without images", () => {
    const unsafe = injectProductImagePreloadHtml(
      html,
      '/x.webp" onload="alert(1)'
    );
    expect(unsafe).toBe(html);
    expect(
      injectProductImagePreloadHtml(html, "javascript:alert(1)")
    ).toBe(html);
    expect(injectProductImagePreloadHtml(html, "//evil.example/x.webp")).toBe(
      html
    );

    const safe = injectProductImagePreloadHtml(html, "/x.jpg");
    expect(safe).toContain('href="/x.jpg"');
    expect(safe).not.toContain("imagesrcset=");
    expect(injectProductImagePreloadHtml(safe, "/x.jpg")).toBe(safe);
    expect(injectProductImagePreloadHtml(safe, null)).toBe(html);
  });

  it("leaves HTML untouched for missing/mismatched/incomplete products and resolver errors", async () => {
    const cases = [
      vi.fn(async () => null),
      vi.fn(async () => bootPayload({ id: 6 })),
      vi.fn(async () => bootPayload({ images: undefined })),
      vi.fn(async () => {
        throw new Error("db down");
      }),
    ];
    for (const resolveProduct of cases) {
      const out = await applyProductBootToHtml(
        req("/p/5"),
        html,
        { id: 7, name: "Store" },
        { resolveProduct: resolveProduct as any }
      );
      expect(out).toBe(html);
    }
  });
});
