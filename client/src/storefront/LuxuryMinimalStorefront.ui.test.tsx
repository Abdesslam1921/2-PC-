/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LUXURY_MINIMAL_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import { LuxuryMinimalStorefront } from "./LuxuryMinimalStorefront";

const mocks = vi.hoisted(() => ({
  products: [] as Array<Record<string, unknown>>,
  categories: [] as Array<Record<string, unknown>>,
  offers: [] as Array<Record<string, unknown>>,
  addItem: vi.fn(),
  applyBundle: vi.fn(),
  setLocation: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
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
    itemCount: 0,
    subtotal: 0,
    addItem: mocks.addItem,
    applyBundle: mocks.applyBundle,
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  }),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: mocks.products, error: null }),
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
    },
  },
}));

const REAL_THREE_PRODUCTS = [
  {
    id: 21,
    title: "منتج أول",
    description: "وصف عام للمنتج الأول",
    productKind: "physical",
    currency: "DZD",
    collectionName: null,
    price: "4500",
    compareAtPrice: null,
    inventory: 10,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 1, url: "/p1.webp", altText: "منتج أول" }],
    variants: [],
  },
  {
    id: 22,
    title: "منتج ثانٍ",
    description: "وصف عام للمنتج الثاني",
    productKind: "physical",
    currency: "DZD",
    collectionName: null,
    price: "3200",
    compareAtPrice: "4000",
    inventory: 5,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 2, url: "/p2.webp", altText: "منتج ثانٍ" }],
    variants: [],
  },
  {
    id: 23,
    title: "منتج ثالث",
    description: "وصف عام للمنتج الثالث",
    productKind: "physical",
    currency: "DZD",
    collectionName: null,
    price: "6000",
    compareAtPrice: null,
    inventory: 3,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 3, url: "/p3.webp", altText: "منتج ثالث" }],
    variants: [],
  },
];

describe("LuxuryMinimalStorefront", () => {
  beforeEach(() => {
    mocks.products = [];
    mocks.categories = [];
    mocks.offers = [];
    mocks.addItem.mockReset();
    mocks.applyBundle.mockReset();
    mocks.setLocation.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastInfo.mockReset();
  });

  afterEach(cleanup);

  it("renders a clean empty public store without demo items, /demo images, prices, or promises", () => {
    const configWithPreviewDemoOn: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "header"
          ? { ...s, settings: { ...s.settings, previewDemo: true } }
          : s
      ),
    };
    const { container } = render(
      <LuxuryMinimalStorefront
        config={configWithPreviewDemoOn}
        storeName="متجر النور"
        showDemo
      />
    );

    expect(screen.getAllByText("متجر النور").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("لا توجد منتجات متاحة حالياً")).toBeTruthy();
    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(screen.queryByText("مصباح مكتب معدني عصري")).toBeNull();
    expect(container.querySelectorAll('img[src^="/demo/"]')).toHaveLength(0);
    expect(container.querySelectorAll("button")).toHaveLength(0);

    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('footer a[href="/store/returns"]').forEach(el => el.remove());
    expect(clone.textContent ?? "").not.toMatch(
      /(عطور|عطر|ضمان|إرجاع|توصيل سريع|58 ولاية|تقييم|★|خصم)/
    );
  });

  it("reuses Showcase demo items merged alongside real products in preview, blocks cart add, and opens demo PDP in-memory", async () => {
    mocks.products = [REAL_THREE_PRODUCTS[0]];
    const { rerender, container } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
        allowDemo
        showDemo
      />
    );

    expect(
      screen.getByText(
        "معاينة بمحتوى تجريبي مدمج مع منتجاتك — لا يظهر للعملاء في المتجر العام"
      )
    ).toBeTruthy();
    expect(screen.getAllByText("منتج أول").length).toBeGreaterThan(0);
    expect(screen.getAllByText("مصباح مكتب معدني عصري").length).toBeGreaterThan(0);
    expect(screen.getAllByText("تجريبي").length).toBeGreaterThan(0);
    expect(container.querySelectorAll('img[src^="/demo/showcase/"]').length).toBeGreaterThan(0);

    // Turning preview demo OFF hides all demo products and /demo/* imagery
    rerender(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
        allowDemo
        showDemo={false}
      />
    );
    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(screen.queryByText("مصباح مكتب معدني عصري")).toBeNull();
    expect(container.querySelectorAll('img[src^="/demo/"]')).toHaveLength(0);
    expect(screen.getAllByText("منتج أول").length).toBeGreaterThan(0);

    // Re-enable demo and confirm clicking demo opens in-memory read-only PDP
    rerender(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
        allowDemo
        showDemo
      />
    );
    const demoButtons = screen.getAllByRole("button", { name: "منتج تجريبي للمعاينة فقط" });
    expect(demoButtons.length).toBeGreaterThan(0);
    fireEvent.click(demoButtons[0]);
    expect(mocks.addItem).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("مصباح مكتب معدني عصري"));
    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        "منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو إرسال طلب",
        undefined,
        { timeout: 5000 }
      )
    ).toBeTruthy();
  });

  it("strips /demo/* URLs from public stores even when products exist", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    const { container } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );

    expect(container.querySelectorAll('img[src^="/demo/"]')).toHaveLength(0);
    expect(screen.queryByText("تجريبي")).toBeNull();
    // Must not show a broken 2-slide counter when only default /demo/ hero slides existed
    expect(screen.queryByText("1 / 2")).toBeNull();
    expect(screen.queryByRole("button", { name: "الشريحة التالية" })).toBeNull();
  });

  it("hides empty categories completely and renders only populated real categories", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    mocks.categories = [
      { id: 1, name: "فئة فارغة", slug: "empty-cat", productCount: 0, imageUrl: null },
    ];

    const { rerender } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );
    expect(screen.queryByText("فئة فارغة")).toBeNull();
    expect(document.getElementById("luxury-categories")).toBeNull();

    mocks.categories = [
      { id: 1, name: "فئة فارغة", slug: "empty-cat", productCount: 0, imageUrl: null },
      { id: 2, name: "فئة متوفرة", slug: "active-cat", productCount: 3, imageUrl: null },
    ];
    rerender(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );
    expect(screen.queryByText("فئة فارغة")).toBeNull();
    expect(document.getElementById("luxury-categories")).toBeTruthy();
    expect(screen.getAllByText("فئة متوفرة").length).toBeGreaterThan(0);
  });

  it("hides offers when empty and renders offers only when a real bundle exists", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    mocks.offers = [];

    const { rerender } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );
    expect(screen.queryByText("الباقات")).toBeNull();

    mocks.offers = [
      {
        id: 77,
        name: "باقة حقيقية",
        slug: "real-bundle",
        imageUrl: null,
        items: [
          {
            productId: 21,
            quantity: 1,
            title: "منتج أول",
            price: "4500",
            imageUrl: "/p1.webp",
          },
        ],
        pricing: {
          originalTotal: 4500,
          discountAmount: 500,
          bundlePrice: 4000,
          savingPercent: 11,
          freeDelivery: false,
        },
      },
    ];
    rerender(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );
    expect(screen.getByText("الباقات")).toBeTruthy();
    expect(screen.getByText("باقة حقيقية")).toBeTruthy();
  });

  it("renders edge-to-edge object-cover homepage cards without inner box padding and balanced 2-col mobile grid", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    const { container } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );

    const grid = container.querySelector("#luxury-grid .grid") as HTMLElement;
    expect(grid.className).toContain("grid-cols-2");
    const cards = Array.from(grid.querySelectorAll("article"));
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card.className).not.toContain("col-span-2");
      expect(card.className).not.toContain("grow");
      const img = card.querySelector("img");
      expect(img?.className).toContain("object-cover");
      expect(img?.className).not.toContain("object-contain");
      const imgButton = card.querySelector("button");
      expect(imgButton?.className).not.toContain("p-3");
      expect(imgButton?.className).not.toContain("p-5");
    }

    // Only product 22 has compareAtPrice (4000 > 3200) -> exactly 1 discount badge & 1 strikethrough
    expect(screen.getAllByText("-20%")).toHaveLength(1);
    expect(container.querySelectorAll(".line-through")).toHaveLength(1);
  });

  it("hides header cart icon and card add-to-cart buttons when header.settings.showCart is false", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    const cfg: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
        s.type === "header"
          ? { ...s, settings: { ...s.settings, showCart: false } }
          : s
      ),
    };

    render(<LuxuryMinimalStorefront config={cfg} storeName="متجر النور" />);
    expect(screen.queryByRole("button", { name: /السلة/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "أضف إلى السلة" })).toBeNull();
  });

  it("always hides newsletter and testimonials even when enabled in config", () => {
    mocks.products = REAL_THREE_PRODUCTS;
    const cfg: StorefrontConfig = {
      ...DEFAULT_LUXURY_MINIMAL_CONFIG,
      sections: [
        ...DEFAULT_LUXURY_MINIMAL_CONFIG.sections.map(s =>
          s.type === "newsletter"
            ? { ...s, enabled: true, settings: { title: "اشترك في النشرة" } }
            : s
        ),
        {
          id: "testimonials",
          type: "testimonials",
          enabled: true,
          order: 12,
          settings: {},
        },
      ],
    };

    const { container } = render(
      <LuxuryMinimalStorefront config={cfg} storeName="متجر النور" />
    );
    expect(container.querySelector('input[type="email"]')).toBeNull();
    expect(screen.queryByText("اشترك في النشرة")).toBeNull();
  });
});
