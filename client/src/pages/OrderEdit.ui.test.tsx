/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderEdit from "./OrderEdit";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  update: vi.fn(),
}));

const order = {
  id: 5,
  orderNumber: "ABD-000005",
  customerName: "محمد أمين",
  customerPhone: "0550000000",
  customerEmail: "customer@example.com",
  wilaya: "الجزائر",
  wilayaCode: "16",
  municipality: "باب الوادي",
  carrierMunicipality: "باب الوادي",
  deliveryMethod: "home",
  address: "الحي الجديد",
  notes: "ملاحظة",
  fulfillmentStatus: "new",
  items: [
    { id: 1, title: "منتج تجريبي", quantity: 2, unitPrice: "1500.00" },
    { id: 2, title: "منتج ثانٍ", quantity: 1, unitPrice: "800.00" },
  ],
};

vi.mock("wouter", () => ({
  useRoute: () => [true, { id: "5" }],
  useLocation: () => ["/orders/5/edit", mocks.navigate],
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true, loading: false }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    stores: {
      active: {
        useQuery: () => ({
          data: { id: 1, name: "متجر تجريبي" },
          isLoading: false,
        }),
      },
    },
    orders: {
      getById: {
        useQuery: () => ({ data: order, isLoading: false }),
      },
      update: {
        useMutation: (options: any) => ({
          mutate: (input: any) => {
            mocks.update(input);
            options.onSuccess?.();
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/components/PageIntro", () => ({
  PageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function setViewport(width: number) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      const max = /max-width:\s*(\d+)px/.exec(query);
      let matches = true;
      if (min) matches = matches && width >= Number(min[1]);
      if (max) matches = matches && width <= Number(max[1]);
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

function expectItemsAndSave() {
  expect(screen.getAllByText("منتج تجريبي").length).toBeGreaterThan(0);
  expect(screen.getAllByText("منتج ثانٍ").length).toBeGreaterThan(0);
  expect(screen.getAllByText("1500.00 دج").length).toBeGreaterThan(0);
  expect(screen.getAllByText("800.00 دج").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: /حفظ التعديلات/ }));
  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({
      orderId: 5,
      customerName: "محمد أمين",
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  setViewport(1440);
});
afterEach(() => cleanup());

describe("OrderEdit items table", () => {
  it("desktop renders only the full items table and saves the order", () => {
    render(<OrderEdit />);
    expect(screen.getByTestId("order-items-table")).toBeTruthy();
    expect(screen.queryByTestId("order-items-cards")).toBeNull();
    expect(screen.getByRole("columnheader", { name: "المنتج" })).toBeTruthy();
    expectItemsAndSave();
  });

  it("tablet renders only the compact items table and saves the order", () => {
    setViewport(768);
    render(<OrderEdit />);
    expect(screen.getByTestId("order-items-table")).toBeTruthy();
    expect(screen.queryByTestId("order-items-cards")).toBeNull();
    expectItemsAndSave();
  });

  it("mobile renders only item cards and saves the order", () => {
    setViewport(390);
    render(<OrderEdit />);
    expect(screen.getByTestId("order-items-cards")).toBeTruthy();
    expect(screen.queryByTestId("order-items-table")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("order-item-card").length).toBe(2);
    expectItemsAndSave();
  });
});
