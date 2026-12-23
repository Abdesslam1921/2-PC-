/* @vitest-environment jsdom */

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StorePublic from "./StorePublic";
import { DEFAULT_MODERN_CONFIG } from "@shared/storefront/storefrontConfig";

const mocks = vi.hoisted(() => ({
  publicConfig: null as null | {
    templateKey: string;
    storeName: string;
    config: typeof DEFAULT_MODERN_CONFIG;
    fallback?: boolean;
    fallbackReason?: string | null;
  },
}));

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
      storefront: {
        publicConfig: {
          useQuery: () => ({
            isLoading: false,
            data: mocks.publicConfig,
          }),
        },
      },
      products: { publicList: query([]) },
      categories: { publicList: query([]) },
      offers: { publicList: query([]) },
    },
  };
});

describe("StorePublic Modern fallback", () => {
  beforeEach(() => {
    mocks.publicConfig = {
      templateKey: "modern",
      storeName: "متجر بلا إصدار",
      config: DEFAULT_MODERN_CONFIG,
      fallback: true,
      fallbackReason: "no_published_version",
    };
  });
  afterEach(() => cleanup());

  it("renders the read-only Modern fallback payload inside data-sf-root", async () => {
    const { container } = render(<StorePublic />);
    await waitFor(() =>
      expect(screen.getAllByText("متجر بلا إصدار").length).toBeGreaterThan(0)
    );
    expect(screen.getByText("لا توجد منتجات منشورة بعد.")).toBeTruthy();
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
  });

  it("never falls back to the removed legacy catalog when public config is null", async () => {
    mocks.publicConfig = null;
    const { container } = render(<StorePublic />);
    await waitFor(() =>
      expect(screen.getByText("لا توجد منتجات منشورة بعد.")).toBeTruthy()
    );
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
  });
});
