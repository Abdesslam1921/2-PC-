/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import {
  AthleticEditorialStorefront,
  partitionAthleticProducts,
} from "./AthleticEditorialStorefront";
import {
  ATHLETIC_DEMO_CATEGORIES,
  ATHLETIC_DEMO_PRODUCTS,
  stripDemoAssetUrl,
} from "./athleticEditorial/demoData";
import { AthleticEditorialProductLanding } from "./athleticEditorial/AthleticEditorialProductLanding";

const mocks = vi.hoisted(() => ({
  products: [] as Array<Record<string, unknown>>,
  liveProduct: null as Record<string, unknown> | null,
  categories: [] as Array<Record<string, unknown>>,
  offers: [] as Array<Record<string, unknown>>,
  addItem: vi.fn(),
  applyBundle: vi.fn(),
  setLocation: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
  attemptExit: vi.fn((fn: () => void) => fn()),
  buyerChatEnabled: false,
  lastGalleryProps: null as Record<string, unknown> | null,
  lastCodProps: null as Record<string, unknown> | null,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    info: mocks.toastInfo,
    error: vi.fn(),
  },
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/store", mocks.setLocation],
}));
vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    items: [],
    itemCount: 1,
    subtotal: 0,
    addItem: mocks.addItem,
    applyBundle: mocks.applyBundle,
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  }),
  useOptionalCart: () => ({
    items: [],
    itemCount: 1,
    subtotal: 0,
    addItem: mocks.addItem,
  }),
}));
vi.mock("@/lib/runtimeFlags", () => ({
  isAiUiEnabled: () => true,
  isBuyerChatUiEnabled: () => mocks.buyerChatEnabled,
}));
vi.mock("@/components/ProductGallery", () => ({
  ProductGallery: (props: Record<string, unknown>) => {
    mocks.lastGalleryProps = props;
    return <div data-testid="gallery-stub" />;
  },
}));
vi.mock("@/components/DirectCodOrderForm", () => ({
  DirectCodOrderForm: (props: Record<string, unknown>) => {
    mocks.lastCodProps = props;
    return <div id="product-order-form" data-testid="cod-form-stub" />;
  },
}));
vi.mock("@/components/SharkCodExitPopup", () => ({
  SharkCodExitPopup: React.forwardRef(function ExitStub(_props, ref) {
    React.useImperativeHandle(ref, () => ({
      attemptExit: mocks.attemptExit,
      deactivate: vi.fn(),
    }));
    return <div data-testid="exit-popup-stub" />;
  }),
}));
vi.mock("@/components/FloatingChatbot", () => ({
  default: ({ audience }: { audience: string }) =>
    audience === "buyer" && !mocks.buyerChatEnabled ? null : (
      <div data-testid="buyer-chat-stub" />
    ),
}));
vi.mock("@/components/ContactBar", () => ({ ContactBar: () => null }));
vi.mock("@/components/ContentGuard", () => ({ ContentGuard: () => null }));
vi.mock("@/components/MessageOrderWidget", () => ({
  MessageOrderWidget: () => null,
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: mocks.products, error: null }),
      },
      publicGet: {
        useQuery: (_input: { id: number }, opts?: { enabled?: boolean }) => ({
          isLoading: false,
          data: opts?.enabled ? mocks.liveProduct : null,
          error: null,
        }),
      },
    },
    categories: {
      publicList: {
        useQuery: () => ({
          isLoading: false,
          data: mocks.categories,
          error: null,
        }),
      },
    },
    offers: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: mocks.offers, error: null }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({ isLoading: false, data: undefined }),
      },
      publicSettings: {
        useQuery: () => ({ isLoading: false, data: null }),
      },
    },
  },
}));

const REAL_PRODUCT = {
  id: 301,
  title: "حذاء تدريب حقيقي",
  description: "وصف منتج حقيقي",
  productKind: "physical" as const,
  currency: "DZD",
  collectionName: "أحذية",
  price: "8500",
  compareAtPrice: null,
  inventory: 8,
  trackInventory: true,
  continueSelling: false,
  images: [{ id: 11, url: "/real-shoe.webp", altText: "حذاء تدريب حقيقي" }],
  variants: [],
  offers: [],
};

describe("AthleticEditorialStorefront", () => {
  beforeEach(() => {
    mocks.products = [];
    mocks.liveProduct = null;
    mocks.categories = [];
    mocks.offers = [];
    mocks.addItem.mockClear();
    mocks.setLocation.mockClear();
    mocks.toastInfo.mockClear();
    mocks.attemptExit.mockClear();
    mocks.buyerChatEnabled = false;
    mocks.lastGalleryProps = null;
    mocks.lastCodProps = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("uses ONLY 6 unique demo products and 4 unique demo categories under /demo/athletic-editorial/", () => {
    expect(ATHLETIC_DEMO_PRODUCTS).toHaveLength(6);
    expect(ATHLETIC_DEMO_CATEGORIES).toHaveLength(4);

    const productUrls = new Set<string>();
    for (const p of ATHLETIC_DEMO_PRODUCTS) {
      const url = p.images[0].url;
      expect(url).toMatch(/^\/demo\/athletic-editorial\//);
      expect(url).not.toContain("/demo/showcase/");
      expect(productUrls.has(url)).toBe(false);
      productUrls.add(url);
    }

    const catUrls = new Set<string>();
    for (const c of ATHLETIC_DEMO_CATEGORIES) {
      expect(c.imageUrl).toMatch(/^\/demo\/athletic-editorial\//);
      expect(c.imageUrl).not.toContain("/demo/showcase/");
      expect(catUrls.has(c.imageUrl)).toBe(false);
      catUrls.add(c.imageUrl);
    }

    expect(stripDemoAssetUrl("/demo/athletic-editorial/prod-1.webp", false)).toBe("");
    expect(stripDemoAssetUrl("/demo/athletic-editorial/prod-1.webp", true)).toBe(
      "/demo/athletic-editorial/prod-1.webp"
    );
  });

  it("renders featured slider and balanced grid without duplicating cards in preview, and filters via unified real+demo category chips in-place", () => {
    mocks.products = [REAL_PRODUCT];
    mocks.categories = [
      { id: 77, name: "إكسسوارات يومية", slug: "daily-acc", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
        allowDemo
      />
    );

    const featured = container.querySelector("#athletic-featured");
    const grid = container.querySelector("#athletic-grid");
    expect(featured).not.toBeNull();
    expect(grid).not.toBeNull();
    expect(featured!.querySelectorAll("article")).toHaveLength(3);
    // 1 real + 6 demo = 7 total -> 3 in featured, 4 in grid (zero duplication)
    expect(grid!.querySelectorAll("article")).toHaveLength(4);

    // Unified category chips include real + all 4 demo categories
    for (const name of ["إكسسوارات يومية", "أحذية", "ملابس رياضية", "إكسسوارات", "تدريب"]) {
      expect(screen.getAllByRole("button", { name }).length).toBeGreaterThan(0);
    }

    // Clicking a real category chip inside preview filters in-place (never navigates away)
    fireEvent.click(screen.getAllByRole("button", { name: "إكسسوارات يومية" })[0]);
    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(container.querySelector("#athletic-featured")).toBeNull();
    // Clicking a chip whose name matches demo/real products filters cleanly
    fireEvent.click(screen.getAllByRole("button", { name: "تدريب" })[0]);
    expect(container.querySelector("#athletic-grid")!.querySelectorAll("article").length).toBeGreaterThan(0);
    expect(screen.getByText("طقم حبل قفز وقفازات تدريب")).toBeTruthy();
  });

  it("renders compact text hero, compact promo, category placeholder, balanced 1-product grid, and broken-image fallback when public demo is OFF", () => {
    mocks.products = [REAL_PRODUCT];
    mocks.categories = [
      { id: 77, name: "إكسسوارات يومية", slug: "daily-acc", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );

    // Compact text hero with NO slider arrows/counter/demo URLs
    const hero = container.querySelector("[data-hero-mode]");
    expect(hero?.getAttribute("data-hero-mode")).toBe("compact-text");
    expect(screen.queryByRole("button", { name: "الشريحة التالية" })).toBeNull();
    expect(container.innerHTML).not.toContain("/demo/athletic-editorial/");

    // Compact promo with no broken image
    const promo = container.querySelector("[data-promo-mode]");
    expect(promo?.getAttribute("data-promo-mode")).toBe("compact");
    expect(promo?.querySelector("img")).toBeNull();

    // Category without image renders dark editorial icon placeholder (not single-letter monogram)
    const catPlaceholder = container.querySelector('[data-category-placeholder="true"]');
    expect(catPlaceholder).not.toBeNull();
    expect(catPlaceholder?.querySelector("svg")).not.toBeNull();
    expect(catPlaceholder?.textContent).toContain("إكسسوارات يومية");

    // Single category tile without image uses compact balanced aspect ratio
    const catTileBtn = catPlaceholder?.closest("button");
    expect(catTileBtn?.className).toContain("aspect-[16/10]");

    // Single product renders balanced 1-column centered layout
    const gridEl = container.querySelector("[data-grid-count]");
    expect(gridEl?.getAttribute("data-grid-count")).toBe("1");
    expect(gridEl?.className).toContain("[--cols:1]");
    expect(gridEl?.className).toContain("justify-center");

    // Broken product image swaps cleanly to compact dark editorial placeholder (no lingering <img>)
    const prodImg = container.querySelector("#athletic-grid article img");
    expect(prodImg).not.toBeNull();
    fireEvent.error(prodImg!);
    expect(container.querySelector("#athletic-grid article img")).toBeNull();
    const prodPlaceholder = container.querySelector(
      '#athletic-grid [data-product-image-placeholder="true"]'
    );
    expect(prodPlaceholder).not.toBeNull();
    expect(prodPlaceholder?.textContent).toContain("حذاء تدريب حقيقي");
    expect(prodPlaceholder?.closest("button")?.className).toContain("aspect-[4/3]");
  });

  it("hides all demo products, categories, and /demo/ URLs on public storefront (allowDemo=false)", () => {
    mocks.products = [REAL_PRODUCT];
    const { container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );

    expect(screen.getByText("حذاء تدريب حقيقي")).toBeTruthy();
    expect(screen.queryByText(ATHLETIC_DEMO_PRODUCTS[0].title)).toBeNull();
    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(container.innerHTML).not.toContain("/demo/athletic-editorial/");
  });

  it("shows empty public store message without demo fallback when store has zero products", () => {
    render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر جديد"
      />
    );
    expect(screen.getByText("لا توجد منتجات متاحة حالياً")).toBeTruthy();
    expect(screen.queryByText(ATHLETIC_DEMO_PRODUCTS[0].title)).toBeNull();
  });

  it("shows demo content by default in preview and hides it cleanly when showDemo=false", () => {
    mocks.products = [REAL_PRODUCT];
    const { rerender, container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
        allowDemo
      />
    );

    expect(screen.getByText(ATHLETIC_DEMO_PRODUCTS[0].title)).toBeTruthy();
    expect(screen.getByText("حذاء تدريب حقيقي")).toBeTruthy();

    rerender(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
        allowDemo
        showDemo={false}
      />
    );
    expect(screen.queryByText(ATHLETIC_DEMO_PRODUCTS[0].title)).toBeNull();
    expect(container.innerHTML).not.toContain("/demo/athletic-editorial/");
  });

  it("respects header.settings.showCart for cart icon and add-to-cart buttons", () => {
    mocks.products = [REAL_PRODUCT];
    const cartOffConfig: StorefrontConfig = {
      ...DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
      sections: DEFAULT_ATHLETIC_EDITORIAL_CONFIG.sections.map(s =>
        s.type === "header" ? { ...s, settings: { ...s.settings, showCart: false } } : s
      ),
    };
    const { rerender } = render(
      <AthleticEditorialStorefront config={cartOffConfig} storeName="متجر الأداء" />
    );
    expect(screen.queryByRole("button", { name: /السلة/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "أضف إلى السلة" })).toBeNull();

    rerender(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );
    expect(screen.getByRole("button", { name: /^السلة \(/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "أضف إلى السلة" })).toBeTruthy();
  });

  it("renders offers section only when real active offers exist", () => {
    mocks.products = [REAL_PRODUCT];
    const { rerender } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );
    expect(screen.queryByText("الباقات")).toBeNull();

    mocks.offers = [
      {
        id: 1,
        name: "باقة الجري",
        slug: "run-pack",
        type: "bundle",
        discountAmount: "1000",
        freeDelivery: true,
        pricing: {
          originalTotal: 17000,
          bundlePrice: 16000,
          discountAmount: 1000,
          savingPercent: 6,
        },
        items: [
          {
            productId: 301,
            title: "حذاء تدريب حقيقي",
            price: "8500",
            quantity: 2,
            imageUrl: "/real-shoe.webp",
            inventory: 8,
            trackInventory: true,
            continueSelling: false,
          },
        ],
      },
    ];
    rerender(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );
    expect(screen.getByText("باقة الجري")).toBeTruthy();
  });

  it("blocks /p/demo-1 on live product route", () => {
    render(
      <AthleticEditorialProductLanding
        mode="live"
        rawId="demo-1"
        templateInfo={{
          templateKey: "athletic-editorial",
          storeName: "متجر الأداء",
          config: DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
        }}
      />
    );
    expect(screen.getByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
  });

  it("renders live PDP with contain+frameless gallery, frameless COD thumbnail, exit popup on back & logo, and buyer chat gate", () => {
    mocks.liveProduct = REAL_PRODUCT;
    mocks.buyerChatEnabled = false;

    const { rerender } = render(
      <AthleticEditorialProductLanding
        mode="live"
        rawId="301"
        templateInfo={{
          templateKey: "athletic-editorial",
          storeName: "متجر الأداء",
          config: DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
        }}
      />
    );

    expect(mocks.lastGalleryProps?.imageFit).toBe("contain");
    expect(mocks.lastGalleryProps?.frameless).toBe(true);
    expect(mocks.lastCodProps?.productImageFit).toBe("contain");
    expect(mocks.lastCodProps?.framelessImage).toBe(true);
    expect(screen.queryByTestId("buyer-chat-stub")).toBeNull();

    // Both back-to-store button and logo button trigger SharkCodExitPopup
    fireEvent.click(screen.getByRole("button", { name: "العودة للمتجر" }));
    fireEvent.click(screen.getByRole("button", { name: "العودة إلى الرئيسية" }));
    expect(mocks.attemptExit).toHaveBeenCalledTimes(2);

    // When CHAT_BUYER_ENABLED is true, chatbot renders
    mocks.buyerChatEnabled = true;
    rerender(
      <AthleticEditorialProductLanding
        mode="live"
        rawId="301"
        templateInfo={{
          templateKey: "athletic-editorial",
          storeName: "متجر الأداء",
          config: DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
        }}
      />
    );
    expect(screen.getByTestId("buyer-chat-stub")).toBeTruthy();
  });

  it("balances 4-item product grid and 5-item categories row, and demotes a broken-image product from featured to grid without hiding it", () => {
    mocks.products = [
      {
        ...REAL_PRODUCT,
        id: 401,
        title: "مصباح مكتب تجريبي للطلب",
        images: [{ id: 12, url: "/missing-lamp.webp", altText: "مصباح مكتب تجريبي للطلب" }],
      },
    ];
    mocks.categories = [
      { id: 77, name: "إكسسوارات يومية", slug: "daily-acc", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
        allowDemo
      />
    );

    const gridEl = container.querySelector("[data-grid-count]");
    expect(gridEl?.getAttribute("data-grid-count")).toBe("4");
    expect(gridEl?.className).toContain("lg:[--cols:4]");
    expect(gridEl?.className).toContain("justify-center");

    const catEl = container.querySelector("[data-categories-count]");
    expect(catEl?.getAttribute("data-categories-count")).toBe("5");
    expect(catEl?.className).toContain("lg:[--cols:5]");
    expect(catEl?.className).toContain("justify-center");

    // Simulate broken image inside featured slider (native error event)
    const featuredImg = container.querySelector("#athletic-featured article img");
    expect(featuredImg).not.toBeNull();
    expect(featuredImg?.className).toContain("text-transparent");
    fireEvent(featuredImg!, new Event("error"));

    // Lamp is demoted out of featured (3 valid athletic images remain) and kept visible in grid with editorial placeholder
    expect(
      container.querySelector("#athletic-featured")?.textContent
    ).not.toContain("مصباح مكتب تجريبي للطلب");
    expect(
      container.querySelectorAll('#athletic-featured [data-product-image-placeholder="true"]')
    ).toHaveLength(0);
    expect(
      container.querySelector("#athletic-grid")?.textContent
    ).toContain("مصباح مكتب تجريبي للطلب");
    expect(
      container.querySelector('#athletic-grid [data-product-image-placeholder="true"]')
    ).not.toBeNull();
  });

  it("prioritizes products with valid images in featured and keeps imageless products in grid", () => {
    const noImg = { ...REAL_PRODUCT, id: 501, title: "بلا صورة", images: [] };
    const withBroken = {
      ...REAL_PRODUCT,
      id: 502,
      title: "صورة مكسورة",
      images: [{ id: 1, url: "/broken.webp", altText: "مكسورة" }],
    };
    const valid = [503, 504, 505, 506].map(id => ({
      ...REAL_PRODUCT,
      id,
      title: `منتج ${id}`,
      images: [{ id, url: `/valid-${id}.webp`, altText: `منتج ${id}` }],
    }));

    const result = partitionAthleticProducts(
      [noImg, withBroken, ...valid],
      { "/broken.webp": true },
      { isFiltering: false, hasFeatured: true, hasGrid: true }
    );
    expect(result.featuredProducts.map(p => p.id)).toEqual([503, 504, 505]);
    expect(result.gridProducts.map(p => p.id)).toEqual([501, 502, 506]);
  });

  it("uses the first valid product image as category cover when category has no own image", () => {
    mocks.products = [
      {
        ...REAL_PRODUCT,
        id: 601,
        title: "حقيبة كتف",
        categoryIds: [88],
        collectionName: "إكسسوارات يومية",
        images: [
          { id: 1, url: "/cat-broken.webp", altText: "مكسورة" },
          { id: 2, url: "/cat-valid-from-product.webp", altText: "صالحة" },
        ],
      },
    ];
    mocks.categories = [
      { id: 88, name: "إكسسوارات يومية", slug: "daily-acc", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <AthleticEditorialStorefront
        config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
        storeName="متجر الأداء"
      />
    );

    const catImg = container.querySelector("#athletic-categories img");
    expect(catImg?.getAttribute("src")).toBe("/cat-broken.webp");
    fireEvent.error(catImg!);
    const fallbackImg = container.querySelector("#athletic-categories img");
    expect(fallbackImg?.getAttribute("src")).toBe("/cat-valid-from-product.webp");
    fireEvent.error(fallbackImg!);
    expect(container.querySelector("#athletic-categories img")).toBeNull();
    expect(
      container.querySelector('#athletic-categories [data-category-placeholder="true"]')
    ).not.toBeNull();
  });

  it("swaps an already-failed image (complete=true, naturalWidth=0) to placeholder on mount", () => {
    const completeDesc = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "complete"
    );
    const widthDesc = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "naturalWidth"
    );
    Object.defineProperty(HTMLImageElement.prototype, "complete", {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
      configurable: true,
      get: () => 0,
    });
    try {
      mocks.products = [
        {
          ...REAL_PRODUCT,
          id: 402,
          title: "منتج بصورة معطوبة مسبقاً",
          images: [{ id: 13, url: "/already-404.webp", altText: "صورة معطوبة" }],
        },
      ];
      const { container } = render(
        <AthleticEditorialStorefront
          config={DEFAULT_ATHLETIC_EDITORIAL_CONFIG}
          storeName="متجر الأداء"
        />
      );
      expect(container.querySelector("#athletic-grid article img")).toBeNull();
      expect(
        container.querySelector('#athletic-grid [data-product-image-placeholder="true"]')
      ).not.toBeNull();
    } finally {
      if (completeDesc) {
        Object.defineProperty(HTMLImageElement.prototype, "complete", completeDesc);
      }
      if (widthDesc) {
        Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", widthDesc);
      }
    }
  });
});
