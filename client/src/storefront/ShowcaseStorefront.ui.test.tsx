/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShowcaseStorefront } from "./ShowcaseStorefront";
import { DEFAULT_SHOWCASE_CONFIG } from "@shared/storefront/storefrontConfig";

const mocks = vi.hoisted(() => ({
  products: [] as Array<Record<string, unknown>>,
  addItem: vi.fn(),
  setLocation: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/store", mocks.setLocation],
}));
vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    items: [],
    itemCount: 2,
    subtotal: 0,
    addItem: mocks.addItem,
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
        useQuery: () => ({ isLoading: false, data: [], error: null }),
      },
    },
    offers: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: [], error: null }),
      },
    },
  },
}));

describe("ShowcaseStorefront", () => {
  beforeEach(() => {
    mocks.products = [];
    mocks.addItem.mockReset();
    mocks.setLocation.mockReset();
  });
  afterEach(() => cleanup());

  it("renders cleanly for an empty store without products", () => {
    render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
      />
    );
    expect(screen.getAllByText("متجر شو كيس").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getAllByText("لا توجد منتجات منشورة بعد.").length).toBeGreaterThan(0);
  });

  it("renders slider, grid, promo, benefits, footer and supports add-to-cart + search", () => {
    mocks.products = [
      {
        id: 10,
        title: "سماعة لاسلكية برو",
        description: "صوت نقي وبطارية طويلة",
        productKind: "physical",
        currency: "DZD",
        collectionName: "إلكترونيات",
        price: "4500",
        compareAtPrice: "6000",
        inventory: 12,
        trackInventory: true,
        continueSelling: false,
        images: [{ id: 1, url: "/p1.webp", altText: "سماعة" }],
        variants: [],
      },
      {
        id: 11,
        title: "ساعة ذكية رياضية",
        description: "مقاومة للماء",
        productKind: "physical",
        currency: "DZD",
        collectionName: "إكسسوارات",
        price: "7200",
        compareAtPrice: null,
        inventory: 5,
        trackInventory: true,
        continueSelling: false,
        images: [{ id: 2, url: "/p2.webp", altText: "ساعة" }],
        variants: [],
      },
    ];

    render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
      />
    );

    expect(screen.getByRole("heading", { name: "الأكثر طلبًا" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "كل المنتجات" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "لماذا تختارنا" })).toBeTruthy();
    expect(screen.getByLabelText("السابق")).toBeTruthy();
    expect(screen.getByLabelText("التالي")).toBeTruthy();

    fireEvent.click(screen.getAllByText("أضف إلى السلة")[0]);
    expect(mocks.addItem).toHaveBeenCalledTimes(1);

    const searchInput = screen.getByPlaceholderText("ابحث عن منتج…");
    fireEvent.change(searchInput, { target: { value: "ساعة" } });
    expect(screen.getAllByText("ساعة ذكية رياضية").length).toBeGreaterThan(0);
    expect(screen.queryByText("سماعة لاسلكية برو")).toBeNull();
  });
});
