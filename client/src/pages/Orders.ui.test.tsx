/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageContext";
import Orders, { sameWilayaCode } from "./Orders";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  label: vi.fn(),
  bulk: vi.fn(),
  sync: vi.fn(),
  createManual: vi.fn(),
  invalidate: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/orders", mocks.navigate],
  useSearch: () => "",
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orders: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: [
            {
              id: 12,
              orderNumber: "ABD-000012",
              customerName: "محمد أمين",
              customerPhone: "0550000000",
              wilaya: "الجزائر",
              municipality: "باب الوادي",
              address: "الحي الجديد",
              total: "2500.00",
              fulfillmentStatus: "new",
              createdAt: new Date("2026-12-07T10:00:00Z"),
              carrierTracking: "EC123456",
              carrierStatus: "picked",
              shippingLabelUrl: null,
              items: [{ id: 1, productId: 5, title: "تجريبي" }],
            },
          ],
        }),
      },
      updateStatus: {
        useMutation: () => ({
          mutate: mocks.mutate,
          isPending: false,
          error: null,
        }),
      },
      createManual: {
        useMutation: () => ({
          mutate: mocks.createManual,
          isPending: false,
          error: null,
        }),
      },
    },
    delivery: {
      carriers: {
        useQuery: () => ({
          data: [
            {
              id: 7,
              provider: "ecotrack",
              accountName: "HHD EXPRESS",
              status: "connected",
            },
          ],
        }),
      },
      createShippingLabel: {
        useMutation: () => ({ mutate: mocks.label, isPending: false }),
      },
      bulkUploadEcotrack: {
        useMutation: () => ({ mutate: mocks.bulk, isPending: false }),
      },
      syncEcotrackStatus: {
        useMutation: () => ({ mutate: mocks.sync, isPending: false }),
      },
    },
    messageOrder: {
      list: {
        useQuery: () => ({
          data: [],
          refetch: vi.fn(),
          isLoading: false,
        }),
      },
      updateStatus: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
      },
    },
    products: {
      list: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
    useUtils: () => ({
      orders: {
        list: {
          invalidate: mocks.invalidate,
          cancel: vi.fn(),
          getData: () => [],
          setData: vi.fn(),
        },
      },
      messageOrder: { list: { invalidate: vi.fn() } },
    }),
  },
}));

function renderOrders() {
  localStorage.setItem("ordream:locale", "ar");
  return render(
    <LanguageProvider>
      <Orders />
    </LanguageProvider>
  );
}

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

function expectOperationalActions() {
  fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000012"), {
    target: { value: "processing" },
  });
  expect(mocks.mutate).toHaveBeenCalledWith({
    orderId: 12,
    fulfillmentStatus: "processing",
  });

  fireEvent.click(screen.getByRole("button", { name: "إنشاء بوليصة" }));
  expect(mocks.label).toHaveBeenCalledWith({
    orderId: 12,
    tracking: "EC123456",
  });

  fireEvent.click(screen.getByLabelText("تحديد ABD-000012"));
  fireEvent.click(
    screen.getByRole("button", { name: "رفع المحدد إلى Ecotrack" })
  );
  expect(mocks.bulk).toHaveBeenCalledWith({
    orderIds: [12],
    connectionId: 7,
  });

  fireEvent.click(screen.getByLabelText("تعديل ABD-000012"));
  expect(mocks.navigate).toHaveBeenCalledWith("/orders/12/edit");

  fireEvent.click(screen.getByRole("button", { name: "تجريبي" }));
  expect(mocks.navigate).toHaveBeenCalledWith("/products/5/edit");

  fireEvent.click(screen.getByRole("button", { name: "إنشاء طلب يدوي" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
}

describe("Orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setViewport(1440);
  });
  afterEach(() => cleanup());

  it("matches Ecotrack wilaya codes with and without a leading zero", () => {
    expect(sameWilayaCode("05", 5)).toBe(true);
    expect(sameWilayaCode("16", "16")).toBe(true);
    expect(sameWilayaCode("09", "19")).toBe(false);
  });

  it("desktop renders only the full table and supports every row action", () => {
    renderOrders();
    expect(screen.getByTestId("orders-table")).toBeTruthy();
    expect(screen.queryByTestId("orders-cards")).toBeNull();
    expect(screen.getByText("تحديث الحالة")).toBeTruthy();
    expectOperationalActions();
  });

  it("tablet renders only the compact table", () => {
    setViewport(768);
    renderOrders();
    expect(screen.getByTestId("orders-table")).toBeTruthy();
    expect(screen.queryByTestId("orders-cards")).toBeNull();
    expect(screen.queryByText("تحديث الحالة")).toBeNull();
    expect(screen.getByText("الحي الجديد")).toBeTruthy();
    expectOperationalActions();
  });

  it("mobile renders only cards with tel, status, label, edit, select and manual order", () => {
    setViewport(390);
    renderOrders();
    expect(screen.getByTestId("orders-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();

    const phone = screen.getByRole("link", {
      name: "اتصال بالعميل محمد أمين",
    });
    expect(phone.getAttribute("href")).toBe("tel:0550000000");

    expectOperationalActions();
  });
});
