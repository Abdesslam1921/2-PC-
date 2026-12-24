/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StoreCart from "./StoreCart";
import Checkout from "./Checkout";

const mocks = vi.hoisted(() => ({
  updateQuantity: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  setLocation: vi.fn(),
  publicConfig: null as null | {
    templateKey: string;
    config: { theme?: Record<string, unknown> };
  },
}));
const cart = {
  items: [
    {
      lineId: "7-11",
      productId: 7,
      variantId: 11,
      title: "حقيبة عملية",
      imageUrl: "/bag.jpg",
      price: "4200.00",
      quantity: 2,
      maxQuantity: 4,
    },
  ],
  itemCount: 2,
  subtotal: 8400,
  addItem: vi.fn(),
  updateQuantity: mocks.updateQuantity,
  removeItem: mocks.removeItem,
  clearCart: mocks.clearCart,
};

vi.mock("@/contexts/CartContext", () => ({ useCart: () => cart }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      publicList: { useQuery: () => ({ isLoading: false, data: [] }) },
    },
    orders: {
      createCod: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
      },
    },
    digital: {
      createOrder: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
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
  useLocation: () => ["/store/cart", mocks.setLocation],
}));

describe("Storefront cart and checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicConfig = null;
    cart.items = [
      {
        lineId: "7-11",
        productId: 7,
        variantId: 11,
        title: "حقيبة عملية",
        imageUrl: "/bag.jpg",
        price: "4200.00",
        quantity: 2,
        maxQuantity: 4,
      },
    ];
    cart.itemCount = 2;
    cart.subtotal = 8400;
  });
  afterEach(() => cleanup());

  it("updates quantities, removes an item, and displays the live cart summary", () => {
    render(<StoreCart />);
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    expect(screen.getByText("ملخص السلة")).toBeTruthy();
    const total = `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(8400)} دج`;
    expect(screen.getAllByText(total).length).toBeGreaterThanOrEqual(2);
    const increase = screen.getByRole("button", {
      name: "زيادة كمية حقيبة عملية",
    });
    expect(increase.className).toContain("size-11");
    fireEvent.click(increase);
    expect(mocks.updateQuantity).toHaveBeenCalledWith("7-11", 3);
    const remove = screen.getByRole("button", { name: "حذف حقيبة عملية" });
    expect(remove.className).toContain("size-11");
    fireEvent.click(remove);
    expect(mocks.removeItem).toHaveBeenCalledWith("7-11");
  });

  it("shows a sane empty cart state when the store has no products in cart", () => {
    cart.items = [];
    cart.itemCount = 0;
    cart.subtotal = 0;
    render(<StoreCart />);
    expect(screen.getByText("سلتك فارغة")).toBeTruthy();
    expect(screen.getByRole("button", { name: /اكتشف المنتجات/ })).toBeTruthy();
  });

  it("applies published template tokens to the cart, header, and footer", () => {
    mocks.publicConfig = {
      templateKey: "bold",
      config: { theme: {} },
    };
    const { container } = render(<StoreCart />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#F5B13D");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#0C2A26"
    );
    const cartButton = screen.getByRole("button", { name: "سلة المشتريات" });
    expect(cartButton.className).toContain("size-11");
    expect(cartButton.className).toContain(
      "text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
    );
    const badge = cartButton.querySelector("span");
    expect(badge?.className).toContain(
      "text-[var(--sf-color-primary-foreground,#FFFFFF)]"
    );
    const footer = container.querySelector("footer") as HTMLElement;
    expect(footer.className).toContain(
      "text-[var(--sf-color-text-muted,#576B66)]"
    );
  });

  it("shows items and total in the checkout review", () => {
    render(<Checkout />);
    expect(screen.getByText("بيانات الاستلام")).toBeTruthy();
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    expect(screen.getByText("الكمية: 2")).toBeTruthy();
    const total = `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(8400)} دج`;
    expect(screen.getAllByText(total).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("الدفع عند الاستلام")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /تأكيد الطلب والدفع عند الاستلام/ })
    ).toBeTruthy();
  });
});
