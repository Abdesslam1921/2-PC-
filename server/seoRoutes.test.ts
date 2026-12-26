import { describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import express from "express";
import type { Request, Response } from "express";
import type { Store } from "../drizzle/schema";
import {
  applySeoToHtml,
  classifySeoPath,
  createSeoGuard,
  isHtmlNavigationPath,
  isPublicSeoPath,
  registerSeoRoutes,
  requestPath,
  seoStateFor,
} from "./seoRoutes";

const store = {
  id: 5,
  ownerId: 1,
  name: "متجر الاختبار",
  slug: "shop",
  language: "dz-ar",
  templateId: null,
  aiStyleConfig: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
} as Store;

const product = {
  id: 7,
  title: "حقيبة",
  description: "<p>وصف</p>",
  price: "4500.00",
  currency: "DZD",
  inventory: 2,
  trackInventory: true,
  continueSelling: false,
  images: [{ url: "/bag.jpg" }],
  variants: [],
  offers: [],
};

function makeReq(path: string, host = "shop.abdou-store.com") {
  return {
    method: "GET",
    headers: { host, "x-forwarded-proto": "https" },
    originalUrl: path,
    url: path,
    protocol: "http",
  } as unknown as Request;
}

function makeRes(storeValue: Store | null = store) {
  const headers: Record<string, string> = {};
  const res: any = {
    locals: { store: storeValue },
    statusCode: 200,
    setHeader(key: string, value: string) {
      headers[key.toLowerCase()] = String(value);
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
  };
  return { res: res as Response, headers };
}

function guardWith(overrides: Record<string, unknown> = {}) {
  return createSeoGuard({
    resolveStore: vi.fn(async () => store),
    getProduct: vi.fn(async (id: number) => (id === 7 ? product : undefined)),
    getBundle: vi.fn(async (slug: string) =>
      slug === "winter"
        ? {
            name: "باقة الشتاء",
            slug,
            imageUrl: "/winter.jpg",
            updatedAt: new Date(),
            pricing: { bundlePrice: 9000, originalTotal: 10000, freeDelivery: true },
            items: [
              { title: "حقيبة", quantity: 1, imageUrl: "/bag.jpg", currency: "DZD" },
              { title: "وشاح", quantity: 2, imageUrl: "/scarf.jpg", currency: "DZD" },
            ],
          }
        : undefined
    ),
    getCategory: vi.fn(async (slug: string) =>
      slug === "bags"
        ? {
            category: {
              name: "حقائب",
              slug,
              imageUrl: "/category.jpg",
              updatedAt: new Date(),
            },
            products: [
              { id: 7, title: "حقيبة", price: "4500.00", images: [{ url: "/bag.jpg" }] },
            ],
          }
        : undefined
    ),
    ...overrides,
  } as any);
}

describe("SEO route scope", () => {
  it("classifies public entity, private and unknown paths", () => {
    expect(classifySeoPath("/")).toBe("public-store");
    expect(classifySeoPath("/store")).toBe("public-store");
    expect(classifySeoPath("/p/42")).toBe("public-product");
    expect(classifySeoPath("/b/winter")).toBe("public-bundle");
    expect(classifySeoPath("/store/category/shoes")).toBe("public-category");
    expect(classifySeoPath("/store/privacy")).toBe("public-legal");
    expect(classifySeoPath("/store/terms")).toBe("public-legal");
    expect(classifySeoPath("/store/returns")).toBe("public-legal");
    expect(isPublicSeoPath("/store/privacy")).toBe(true);
    expect(classifySeoPath("/store/cart")).toBe("private");
    expect(classifySeoPath("/store/checkout")).toBe("private");
    expect(classifySeoPath("/dashboard")).toBe("private");
    expect(classifySeoPath("/store/editor")).toBe("private");
    expect(classifySeoPath("/store/theme-legacy")).toBe("private");
    expect(classifySeoPath("/funnels/ai/preview/1")).toBe("private");
    expect(classifySeoPath("/random")).toBe("other");
  });

  it("keeps the legacy public-path predicate", () => {
    ["/", "/store", "/p/42", "/b/winter", "/store/category/shoes"].forEach(
      path => expect(isPublicSeoPath(path), path).toBe(true)
    );
    [
      "/dashboard",
      "/login",
      "/api/trpc",
      "/store/cart",
      "/store/checkout",
      "/store/editor",
      "/random",
    ].forEach(path => expect(isPublicSeoPath(path), path).toBe(false));
  });

  it("skips API and asset requests", () => {
    expect(isHtmlNavigationPath("/api/trpc")).toBe(false);
    expect(isHtmlNavigationPath("/manus-storage/a.jpg")).toBe(false);
    expect(isHtmlNavigationPath("/@vite/client")).toBe(false);
    expect(isHtmlNavigationPath("/robots.txt")).toBe(false);
    expect(isHtmlNavigationPath("/sitemap.xml")).toBe(false);
    expect(isHtmlNavigationPath("/p/7")).toBe(true);
  });

  it("builds canonical from configured origin, never from Host/X-Forwarded-Proto", async () => {
    vi.stubEnv("APP_BASE_DOMAIN", "abdou-store.com");
    try {
      const req = {
        method: "GET",
        headers: {
          host: "evil.example.com",
          "x-forwarded-proto": "http",
        },
        originalUrl: "/",
        url: "/",
        protocol: "http",
      } as unknown as Request;
      const { res } = makeRes(store);
      await guardWith()(req, res, vi.fn());

      const html = await applySeoToHtml(
        req,
        "<html><head></head><body></body></html>",
        store
      );
      expect(html).toContain('rel="canonical" href="https://shop.abdou-store.com/"');
      expect(html).toContain('property="og:url" content="https://shop.abdou-store.com/"');
      expect(html).not.toContain("evil.example.com");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("uses the configured marketing origin when no store is resolved", async () => {
    vi.stubEnv("APP_BASE_DOMAIN", "abdou-store.com");
    try {
      const req = makeReq("/", "abdou-store.com");
      const { res } = makeRes(null);
      await guardWith()(req, res, vi.fn());
      const html = await applySeoToHtml(
        req,
        "<html><head></head><body></body></html>",
        null
      );
      expect(html).toContain('rel="canonical" href="https://abdou-store.com/"');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("strips query/hash from the request path", () => {
    const req = {
      originalUrl: "/p/42?utm=fb#top",
      url: "/p/42?utm=fb#top",
    } as unknown as Request;
    expect(requestPath(req)).toBe("/p/42");
  });
});

describe("SEO route guard", () => {
  it("marks private routes noindex through header and meta", async () => {
    const req = makeReq("/store/cart");
    const { res, headers } = makeRes();
    const next = vi.fn();
    await guardWith()(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(seoStateFor(req)?.index).toBe(false);

    const html = await applySeoToHtml(req, "<html><head><title>x</title></head><body></body></html>", store);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain("<title>x</title>");
  });

  it("answers 404 + noindex for an unresolved store host", async () => {
    const resolveStore = vi.fn(async () => null);
    const req = makeReq("/", "missing.abdou-store.com");
    const { res, headers } = makeRes(null);
    const next = vi.fn();
    await guardWith({ resolveStore })(req, res, next);

    expect(res.statusCode).toBe(404);
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(seoStateFor(req)?.reason).toBe("store_unresolved");

    // The SPA shell calls res.status(200); the explicit 404 must survive.
    res.status(200);
    expect(res.statusCode).toBe(404);
  });

  it("treats an inactive store exactly like an unresolved host", async () => {
    const resolveStore = vi.fn(async () => null);
    const req = makeReq("/p/7", "inactive.abdou-store.com");
    const { res } = makeRes(null);
    const next = vi.fn();
    await guardWith({ resolveStore })(req, res, next);
    expect(res.statusCode).toBe(404);
    expect(seoStateFor(req)?.index).toBe(false);
  });

  it("answers 503 + noindex when the store lookup fails", async () => {
    const resolveStore = vi.fn(async () => {
      throw new Error("db down");
    });
    const req = makeReq("/", "shop.abdou-store.com");
    const { res, headers } = makeRes(null);
    const next = vi.fn();
    await guardWith({ resolveStore })(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(seoStateFor(req)?.reason).toBe("store_lookup_failed");
  });

  it("answers 404 + noindex for a missing product", async () => {
    const req = makeReq("/p/999");
    const { res, headers } = makeRes();
    const next = vi.fn();
    await guardWith()(req, res, next);

    expect(res.statusCode).toBe(404);
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(seoStateFor(req)?.reason).toBe("product_not_found");
  });

  it("answers 404 + noindex for a missing bundle and category", async () => {
    const missingBundle = makeReq("/b/nope");
    const bundleRes = makeRes();
    await guardWith()(missingBundle, bundleRes.res, vi.fn());
    expect(bundleRes.res.statusCode).toBe(404);

    const missingCategory = makeReq("/store/category/nope");
    const categoryRes = makeRes();
    await guardWith()(missingCategory, categoryRes.res, vi.fn());
    expect(categoryRes.res.statusCode).toBe(404);
  });

  it("keeps existing entities indexable and reuses the resolved product", async () => {
    const req = makeReq("/p/7");
    const { res, headers } = makeRes();
    const next = vi.fn();
    await guardWith()(req, res, next);

    expect(res.statusCode).toBe(200);
    expect(headers["x-robots-tag"]).toBeUndefined();
    const state = seoStateFor(req);
    expect(state?.index).toBe(true);
    expect(state?.product?.title).toBe("حقيبة");

    const html = await applySeoToHtml(
      req,
      "<html><head><title>base</title></head><body></body></html>",
      store
    );
    expect(html).toContain("حقيبة");
    expect(html).toContain('rel="canonical"');
    expect(html).not.toContain("noindex");
  });

  it("builds bundle and category metadata from the resolved entities", async () => {
    const bundleReq = makeReq("/b/winter");
    const bundleRes = makeRes();
    await guardWith()(bundleReq, bundleRes.res, vi.fn());
    expect(seoStateFor(bundleReq)?.index).toBe(true);
    const bundleHtml = await applySeoToHtml(
      bundleReq,
      "<html><head></head><body></body></html>",
      store
    );
    expect(bundleHtml).toContain("باقة الشتاء | متجر الاختبار");
    expect(bundleHtml).toContain('"price":"9000.00"');
    expect(bundleHtml).toContain("BreadcrumbList");

    const categoryReq = makeReq("/store/category/bags");
    const categoryRes = makeRes();
    await guardWith()(categoryReq, categoryRes.res, vi.fn());
    expect(seoStateFor(categoryReq)?.index).toBe(true);
    const categoryHtml = await applySeoToHtml(
      categoryReq,
      "<html><head></head><body></body></html>",
      store
    );
    expect(categoryHtml).toContain("حقائب | متجر الاختبار");
    expect(categoryHtml).toContain("CollectionPage");
    expect(categoryHtml).toContain("ItemList");
    expect(categoryHtml).toContain("https://shop.abdou-store.com/p/7");
  });

  it("keeps the main domain indexable when no store is involved", async () => {
    const req = makeReq("/", "abdou-store.com");
    const { res } = makeRes(null);
    const next = vi.fn();
    await guardWith()(req, res, next);

    expect(res.statusCode).toBe(200);
    expect(seoStateFor(req)?.index).toBe(true);
    const html = await applySeoToHtml(
      req,
      "<html><head></head><body></body></html>",
      null
    );
    expect(html).toContain("عبده ستور");
  });
});

describe("robots.txt", () => {
  async function robotsFor(
    storeValue: Store | null
  ): Promise<{ body: string; headers: Headers }> {
    const app = express();
    app.use((_req, res, next) => {
      res.locals.store = storeValue;
      next();
    });
    registerSeoRoutes(app);
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server.once("listening", () => resolve()));
    const port = (server.address() as AddressInfo).port;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/robots.txt`);
      return { body: await response.text(), headers: response.headers };
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  }

  it("advertises the sitemap only for an active resolved store", async () => {
    vi.stubEnv("APP_BASE_DOMAIN", "abdou-store.com");
    try {
      const withStore = await robotsFor(store);
      expect(withStore.body).toContain(
        "Sitemap: https://shop.abdou-store.com/sitemap.xml"
      );
      expect(withStore.headers.get("vary")).toBe("Host");
      expect(withStore.headers.get("x-store-id")).toBe("5");

      // Inactive/unresolved stores never reach res.locals.store (see
      // resolveStoreBySlug), so robots must not advertise a sitemap.
      const withoutStore = await robotsFor(null);
      expect(withoutStore.body).not.toContain("Sitemap:");
      expect(withoutStore.headers.get("vary")).toBe("Host");
      expect(withoutStore.headers.get("x-store-id")).toBe("none");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
