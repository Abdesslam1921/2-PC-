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

  it("renders a clean empty public store without demo items, prices, categories, or promises", () => {
    const { container } = render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
      />
    );

    expect(screen.getAllByText("متجر النور").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("لا توجد منتجات متاحة حالياً")).toBeTruthy();
    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(screen.queryByText("قطعة عرض رقم 1")).toBeNull();
    expect(container.querySelectorAll("button")).toHaveLength(0);

    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('footer a[href="/store/returns"]').forEach(el => el.remove());
    expect(clone.textContent ?? "").not.toMatch(
      /(عطور|عطر|ضمان|إرجاع|توصيل سريع|58 ولاية|تقييم|★|خصم)/
    );
  });

  it("shows demo items only in merchant preview mode, blocks cart add, and opens demo PDP in-memory", async () => {
    render(
      <LuxuryMinimalStorefront
        config={DEFAULT_LUXURY_MINIMAL_CONFIG}
        storeName="متجر النور"
        allowDemo
      />
    );

    expect(
      screen.getByText("معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي")
    ).toBeTruthy();
    expect(screen.getAllByText("تجريبي").length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole("button", { name: "أضف إلى السلة" })[0]);
    expect(mocks.addItem).not.toHaveBeenCalled();
    expect(mocks.toastInfo).toHaveBeenCalled();

    fireEvent.click(screen.getByText("قطعة عرض رقم 1"));
    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        "منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو إرسال طلب",
        undefined,
        { timeout: 5000 }
      )
    ).toBeTruthy();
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

  it("renders uncropped object-contain images, balanced 2-col mobile grid without expanding card 3, and real compareAtPrice only", () => {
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
      expect(img?.className).toContain("object-contain");
      expect(img?.className).not.toContain("object-cover");
    }

    // Only product 22 has compareAtPrice (4000 > 3200) -> exactly 1 discount badge & 1 strikethrough
    expect(screen.getAllByText("-20%")).toHaveLength(1);
    expect(container.querySelectorAll(".line-through")).toHaveLength(1);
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
