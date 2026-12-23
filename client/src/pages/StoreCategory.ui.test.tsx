/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StoreCategory from "./StoreCategory";

const mocks = vi.hoisted(() => ({
  publicConfig: null as null | {
    templateKey: string;
    storeName?: string;
    config: { theme?: Record<string, unknown> };
  },
  data: null as null | {
    category: { id: number; name: string; slug: string; imageUrl: null };
    products: Array<{
      id: number;
      title: string;
      price: string;
      currency: string;
      images: Array<{ url: string }>;
    }>;
  },
  isError: false,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    categories: {
      publicGet: {
        useQuery: () => ({
          isLoading: false,
          isError: mocks.isError,
          data: mocks.data,
        }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({ data: mocks.publicConfig, isLoading: false }),
      },
    },
  },
}));
vi.mock("wouter", () => ({
  useRoute: () => [true, { slug: "accessories" }],
  useLocation: () => ["/store/category/accessories", vi.fn()],
}));

describe("StoreCategory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicConfig = null;
    mocks.isError = false;
    mocks.data = {
      category: { id: 3, name: "إكسسوارات", slug: "accessories", imageUrl: null },
      products: [
        {
          id: 7,
          title: "حقيبة عملية",
          price: "4200.00",
          currency: "DZD",
          images: [{ url: "/bag.jpg" }],
        },
      ],
    };
  });
  afterEach(() => cleanup());

  it("renders the category title and products with the default #0F766E fallback", () => {
    const { container } = render(<StoreCategory />);
    expect(screen.getByText("إكسسوارات")).toBeTruthy();
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
    const price = screen.getByText(/4.?200/);
    expect(price.className).toContain(
      "var(--sf-color-primary-ink,var(--sf-color-primary,#0F766E))"
    );
  });

  it("applies published template tokens to the category page", () => {
    mocks.publicConfig = {
      templateKey: "boutique",
      config: { theme: {} },
    };
    const { container } = render(<StoreCategory />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#2B211A");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#FFFFFF"
    );
    const page = container.querySelector('[dir="rtl"]') as HTMLElement;
    expect(page.className).toContain(
      "bg-[var(--sf-color-background,#FFFCF6)]"
    );
  });

  it("shows the unavailable state for an unknown category", () => {
    mocks.isError = true;
    render(<StoreCategory />);
    expect(screen.getByText("الفئة غير متاحة")).toBeTruthy();
  });
});
