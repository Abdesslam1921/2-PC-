/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModernStorefront } from "./ModernStorefront";
import { DEFAULT_MODERN_CONFIG } from "@shared/storefront/storefrontConfig";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/store", vi.fn()],
}));
vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    items: [],
    itemCount: 0,
    subtotal: 0,
    addItem: vi.fn(),
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  }),
}));
vi.mock("@/lib/trpc", () => {
  const query = (data: unknown) => ({
    useQuery: () => ({ isLoading: false, data, error: null }),
  });
  return {
    trpc: {
      products: { publicList: query([]) },
      categories: { publicList: query([]) },
      offers: { publicList: query([]) },
    },
  };
});

describe("ModernStorefront empty store (new store with no products)", () => {
  afterEach(() => cleanup());

  it("renders the hero, store name and a sane empty products state", () => {
    render(
      <ModernStorefront
        config={DEFAULT_MODERN_CONFIG}
        storeName="متجر جديد فارغ"
      />
    );
    expect(screen.getAllByText("متجر جديد فارغ").length).toBeGreaterThan(0);
    expect(screen.getByText("لا توجد منتجات منشورة بعد.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });
});
