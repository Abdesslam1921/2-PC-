/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TECH_SHOWCASE_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import {
  partitionTechProducts,
  TechShowcaseStorefront,
} from "./TechShowcaseStorefront";
import {
  stripTechDemoAssetUrl,
  TECH_DEMO_CATEGORIES,
  TECH_DEMO_HERO_SLIDES,
  TECH_DEMO_PRODUCTS,
  TECH_DEMO_PROMO_IMAGE,
} from "./techShowcase/demoData";
import { TechShowcaseProductLanding } from "./techShowcase/TechShowcaseProductLanding";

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
  id: 801,
  title: "سماعات لاسلكية حقيقية",
  description: "وصف حقيقي للمنتج",
  productType: "سماعات",
  productKind: "physical" as const,
  sku: "INTERNAL-SKU-999",
  currency: "DZD",
  collectionName: "صوتيات",
  freeDelivery: true,
  price: "7900",
  compareAtPrice: null,
  inventory: 8,
  trackInventory: true,
  continueSelling: false,
  images: [
    { id: 1, url: "/real-headset-black.webp", altText: "أسود" },
    { id: 2, url: "/real-headset-blue.webp", altText: "أزرق" },
  ],
  variants: [
    {
      id: 101,
      color: "أسود",
      size: "128GB",
      price: "7900",
      compareAtPrice: null,
      stock: 5,
      imageId: 1,
      available: true,
    },
    {
      id: 102,
      color: "أزرق",
      size: "256GB",
      price: "8900",
      compareAtPrice: null,
      stock: 3,
      imageId: 2,
      available: true,
    },
  ],
  offers: [],
};

describe("TechShowcaseStorefront", () => {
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

  afterEach(() => cleanup());

  it("references only dedicated /demo/tech-showcase/ assets and strips /demo/ URLs on public storefront", () => {
    for (const slide of TECH_DEMO_HERO_SLIDES) {
      expect(slide.imageUrl).toMatch(/^\/demo\/tech-showcase\//);
      expect(slide.mobileImageUrl).toMatch(/^\/demo\/tech-showcase\//);
    }
    expect(TECH_DEMO_PROMO_IMAGE).toMatch(/^\/demo\/tech-showcase\//);
    expect(TECH_DEMO_CATEGORIES).toHaveLength(4);
    expect(TECH_DEMO_PRODUCTS).toHaveLength(6);
    expect(stripTechDemoAssetUrl("/demo/tech-showcase/promo-tech.webp", false)).toBe("");
    expect(stripTechDemoAssetUrl("/demo/tech-showcase/promo-tech.webp", true)).toBe(
      "/demo/tech-showcase/promo-tech.webp"
    );
  });

  it("renders asymmetric Bento grid from benefits items and falls back cleanly on invalid icon keys", () => {
    const customConfig: StorefrontConfig = {
      ...DEFAULT_TECH_SHOWCASE_CONFIG,
      sections: DEFAULT_TECH_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "benefits"
          ? {
              ...s,
              items: [
                { id: "b1", name: "ميزة بأيقونة غير صالحة", text: "نص تجريبي", icon: "not-a-real-icon" },
                { id: "b2", name: "ميزة ثانية", text: "نص ثانٍ", icon: "shield" },
              ],
            }
          : s
      ),
    };
    const { container } = render(
      <TechShowcaseStorefront config={customConfig} storeName="متجر التقنية" allowDemo />
    );

    const bento = container.querySelector('[data-tech-bento="true"]');
    expect(bento).not.toBeNull();
    const slot0 = container.querySelector('[data-bento-slot="0"]');
    const slot1 = container.querySelector('[data-bento-slot="1"]');
    expect(slot0?.className).toContain("md:col-span-7");
    expect(slot1?.className).toContain("md:col-span-5");
    expect(slot0?.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("ميزة بأيقونة غير صالحة")).toBeTruthy();
  });

  it("hides all demo products and /demo/ URLs when allowDemo=false and renders compact fallbacks", () => {
    mocks.products = [
      { ...REAL_PRODUCT, images: [] },
    ];
    mocks.categories = [
      { id: 91, name: "إكسسوارات يومية", slug: "daily", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <TechShowcaseStorefront config={DEFAULT_TECH_SHOWCASE_CONFIG} storeName="متجر التقنية" />
    );

    expect(container.innerHTML).not.toContain("/demo/tech-showcase/");
    expect(screen.queryByText(TECH_DEMO_PRODUCTS[0].title)).toBeNull();
    expect(screen.getAllByText("سماعات لاسلكية حقيقية").length).toBeGreaterThan(0);
    expect(container.querySelector("[data-hero-mode]")?.getAttribute("data-hero-mode")).toBe(
      "compact-text"
    );
    expect(container.querySelector("[data-promo-mode]")?.getAttribute("data-promo-mode")).toBe(
      "compact"
    );
    expect(container.querySelector('[data-product-image-placeholder="true"]')).not.toBeNull();
    expect(container.querySelector('[data-category-placeholder="true"]')).not.toBeNull();
  });

  it("prioritizes products with valid images in featured and keeps all visible products in grid", () => {
    const noImg = { ...REAL_PRODUCT, id: 901, title: "بلا صورة", images: [] };
    const broken = {
      ...REAL_PRODUCT,
      id: 902,
      title: "صورة مكسورة",
      images: [{ id: 1, url: "/broken.webp", altText: "مكسورة" }],
    };
    const valid = [903, 904, 905, 906].map(id => ({
      ...REAL_PRODUCT,
      id,
      title: `جهاز ${id}`,
      images: [{ id, url: `/ok-${id}.webp`, altText: `جهاز ${id}` }],
    }));

    const out = partitionTechProducts(
      [noImg, broken, ...valid],
      { "/broken.webp": true },
      { isFiltering: false, hasFeatured: true, hasGrid: true }
    );
    expect(out.featuredProducts.map(p => p.id)).toEqual([903, 904, 905]);
    expect(out.gridProducts.map(p => p.id)).toEqual([
      901, 902, 903, 904, 905, 906,
    ]);
  });

  it("uses first valid product image as category cover when category has no own image", () => {
    mocks.products = [
      {
        ...REAL_PRODUCT,
        categoryIds: [55],
        images: [
          { id: 1, url: "/cat-bad.webp", altText: "bad" },
          { id: 2, url: "/cat-good.webp", altText: "good" },
        ],
      },
    ];
    mocks.categories = [
      { id: 55, name: "صوتيات", slug: "audio", productCount: 1, imageUrl: null },
    ];

    const { container } = render(
      <TechShowcaseStorefront config={DEFAULT_TECH_SHOWCASE_CONFIG} storeName="متجر التقنية" />
    );

    const img = container.querySelector("#tech-categories img");
    expect(img?.getAttribute("src")).toBe("/cat-bad.webp");
    fireEvent.error(img!);
    expect(container.querySelector("#tech-categories img")?.getAttribute("src")).toBe(
      "/cat-good.webp"
    );
  });

  it("blocks /p/demo-1 on live product route", () => {
    render(
      <TechShowcaseProductLanding
        mode="live"
        rawId="demo-1"
        templateInfo={{
          templateKey: "tech-showcase",
          storeName: "متجر التقنية",
          config: DEFAULT_TECH_SHOWCASE_CONFIG,
        }}
      />
    );
    expect(screen.getByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
  });

  it("highlights selected variant with 2px border, syncs gallery imageId AND COD form image, and shows ONLY real non-duplicated details in «تفاصيل المنتج»", () => {
    mocks.liveProduct = {
      ...REAL_PRODUCT,
      variants: [
        ...REAL_PRODUCT.variants,
        {
          id: 103,
          color: "رمادي",
          size: "512GB",
          price: "9500",
          compareAtPrice: null,
          stock: 4,
          imageId: null,
          available: true,
        },
      ],
    };

    const { container } = render(
      <TechShowcaseProductLanding
        mode="live"
        rawId="801"
        templateInfo={{
          templateKey: "tech-showcase",
          storeName: "متجر التقنية",
          config: DEFAULT_TECH_SHOWCASE_CONFIG,
        }}
      />
    );

    // Initially variant 1 (imageId: 1) -> activeIndex 0 and first image in COD form
    expect(mocks.lastGalleryProps?.activeIndex).toBe(0);
    expect(mocks.lastCodProps?.productImageUrl).toBe("/real-headset-black.webp");

    // Selected variant has border-2 accent highlight and syncs BOTH gallery imageIndex AND COD productImageUrl
    const secondOpt = screen.getByRole("button", { name: "أزرق · 256GB" });
    fireEvent.click(secondOpt);
    expect(secondOpt.getAttribute("aria-pressed")).toBe("true");
    expect(secondOpt.className).toContain("border-2");
    expect(mocks.lastGalleryProps?.activeIndex).toBe(1);
    expect(mocks.lastCodProps?.productImageUrl).toBe("/real-headset-blue.webp");

    // Selecting a variant without imageId keeps gallery activeIndex and COD productImageUrl mutually consistent
    const thirdOpt = screen.getByRole("button", { name: "رمادي · 512GB" });
    fireEvent.click(thirdOpt);
    expect(thirdOpt.getAttribute("aria-pressed")).toBe("true");
    expect(mocks.lastGalleryProps?.activeIndex).toBe(1);
    expect(mocks.lastCodProps?.productImageUrl).toBe("/real-headset-blue.webp");

    // «تفاصيل المنتج» shows ONLY collectionName, distinct productType, and freeDelivery
    const details = screen.getByTestId("tech-product-details");
    expect(details.textContent).toContain("تفاصيل المنتج");
    expect(details.textContent).toContain("صوتيات");
    expect(details.textContent).toContain("سماعات");
    expect(details.textContent).toContain("توصيل مجاني لهذا المنتج");

    // NEVER shows sku, productKind, duplicate description, or fake «محتويات العلبة»
    expect(details.textContent).not.toContain("INTERNAL-SKU-999");
    expect(details.textContent).not.toContain("physical");
    expect(details.textContent).not.toContain("وصف حقيقي للمنتج");
    expect(container.textContent).not.toContain("محتويات العلبة");

    // COD form receives productFreeDelivery accurately
    expect(mocks.lastCodProps?.productFreeDelivery).toBe(true);
  });

  it("hides «تفاصيل المنتج» completely when only collectionName is present (already shown above title) or empty", () => {
    mocks.liveProduct = {
      ...REAL_PRODUCT,
      productType: null,
      collectionName: "إكسسوارات يومية",
      freeDelivery: false,
      variants: [],
    };

    render(
      <TechShowcaseProductLanding
        mode="live"
        rawId="801"
        templateInfo={{
          templateKey: "tech-showcase",
          storeName: "متجر التقنية",
          config: DEFAULT_TECH_SHOWCASE_CONFIG,
        }}
      />
    );

    expect(screen.queryByTestId("tech-product-details")).toBeNull();
  });

  it("renders distinct Hero slide 3 CTAs and filters by «ساعات ذكية» when clicking primary CTA", () => {
    const { container } = render(
      <TechShowcaseStorefront
        config={DEFAULT_TECH_SHOWCASE_CONFIG}
        storeName="متجر التقنية"
        allowDemo
      />
    );

    const slide3Dot = screen.getByRole("button", { name: "الشريحة 3" });
    fireEvent.click(slide3Dot);

    const primaryCta = container.querySelector(
      '[data-hero-mode="slider"] button[data-cta-href="#tech-cat-wearables"]'
    ) as HTMLButtonElement | null;
    const secondaryCta = container.querySelector(
      '[data-hero-mode="slider"] button[data-cta-href="#tech-categories"]'
    ) as HTMLButtonElement | null;

    expect(primaryCta).not.toBeNull();
    expect(secondaryCta).not.toBeNull();
    expect(primaryCta?.textContent?.trim()).toBe("استكشف الساعات الذكية");
    expect(secondaryCta?.textContent?.trim()).toBe("تصفّح الفئات");

    fireEvent.click(primaryCta!);
    expect(container.querySelector('#tech-grid [data-grid-count]')?.getAttribute("data-grid-count")).toBe("1");
    expect(container.querySelector("#tech-grid")?.textContent).toContain("ساعة ذكية بشاشة AMOLED");
  });
});
