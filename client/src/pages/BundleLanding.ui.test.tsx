/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BundleLanding from "./BundleLanding";

const mocks = vi.hoisted(() => ({
  publicConfig: null as null | {
    templateKey: string;
    config: { theme?: Record<string, unknown> };
  },
  offer: null as null | Record<string, unknown>,
}));

const sampleOffer = {
  id: 21,
  name: "باقة العناية",
  imageUrl: "/bundle.jpg",
  pricing: {
    bundlePrice: 7905,
    originalTotal: 9300,
    discountAmount: 1395,
    freeDelivery: true,
  },
  items: [
    {
      productId: 7,
      title: "حقيبة عملية",
      quantity: 1,
      price: "4200.00",
      imageUrl: "/bag.jpg",
    },
    {
      productId: 8,
      title: "ساعة أنيقة",
      quantity: 1,
      price: "5100.00",
      imageUrl: "/watch.jpg",
    },
  ],
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    offers: {
      publicGet: {
        useQuery: () => ({
          isLoading: false,
          isError: false,
          data: mocks.offer,
        }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({ data: mocks.publicConfig, isLoading: false }),
      },
    },
    orders: {
      createCod: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
      },
    },
    thankYou: {
      publicForProduct: {
        useQuery: () => ({ data: undefined, isLoading: false }),
      },
    },
  },
}));
vi.mock("wouter", () => ({
  useRoute: () => [true, { slug: "bundle-saver" }],
  useLocation: () => ["/b/bundle-saver", vi.fn()],
}));

describe("BundleLanding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicConfig = null;
    mocks.offer = sampleOffer;
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve([]) })
      )
    );
  });
  afterEach(() => cleanup());

  it("renders the bundle contents, price, and COD order form", () => {
    const { container } = render(<BundleLanding />);
    expect(screen.getAllByText("باقة العناية").length).toBeGreaterThan(0);
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    expect(screen.getByText("ساعة أنيقة")).toBeTruthy();
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
  });

  it("applies published template tokens without changing the order form logic", () => {
    mocks.publicConfig = {
      templateKey: "bold",
      config: { theme: {} },
    };
    const { container } = render(<BundleLanding />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#F5B13D");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#0C2A26"
    );
    const page = container.querySelector('[dir="rtl"]') as HTMLElement;
    expect(page.className).toContain(
      "bg-[var(--sf-color-background,var(--paper,#FFFCF6))]"
    );
  });

  it("shows the unavailable state when the bundle is missing", () => {
    mocks.offer = null;
    render(<BundleLanding />);
    expect(screen.getByText("الباقة غير متوفرة حاليًا.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "رجوع" })).toBeTruthy();
  });
});
