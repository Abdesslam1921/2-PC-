/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import { AthleticEditorialStorefront } from "./AthleticEditorialStorefront";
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
  productKind: "physical",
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

  it("uses ONLY dedicated /demo/athletic-editorial/ assets and never showcase assets", () => {
    for (const p of ATHLETIC_DEMO_PRODUCTS) {
      expect(p.images[0].url).toMatch(/^\/demo\/athletic-editorial\//);
      expect(p.images[0].url).not.toContain("/demo/showcase/");
    }
    for (const c of ATHLETIC_DEMO_CATEGORIES) {
      expect(c.imageUrl).toMatch(/^\/demo\/athletic-editorial\//);
      expect(c.imageUrl).not.toContain("/demo/showcase/");
    }
    expect(stripDemoAssetUrl("/demo/athletic-editorial/prod-1.webp", false)).toBe("");
    expect(stripDemoAssetUrl("/demo/athletic-editorial/prod-1.webp", true)).toBe(
      "/demo/athletic-editorial/prod-1.webp"
    );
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
});
