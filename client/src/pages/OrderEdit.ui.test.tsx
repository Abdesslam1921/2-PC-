/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderEdit from "./OrderEdit";
import { LanguageProvider } from "@/i18n/LanguageContext";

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
        useQuery: () => ({ data: { name: "متجر تجريبي" } }),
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

function renderOrderEdit() {
  localStorage.setItem("ordream:locale", "ar");
  return render(
    <LanguageProvider>
      <OrderEdit />
    </LanguageProvider>
  );
}

function expectItemsAndSave() {
  expect(screen.getAllByText("منتج تجريبي").length).toBeGreaterThan(0);
  expect(screen.getAllByText("منتج ثانٍ").length).toBeGreaterThan(0);
  const price1500 = `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(1500)} دج`;
  const price800 = `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(800)} دج`;
  expect(screen.getAllByText(price1500).length).toBeGreaterThan(0);
  expect(screen.getAllByText(price800).length).toBeGreaterThan(0);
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
    renderOrderEdit();
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByTestId("order-items-table")).toBeTruthy();
    expect(screen.queryByTestId("order-items-cards")).toBeNull();
    expect(screen.getByRole("columnheader", { name: "المنتج" })).toBeTruthy();
    expectItemsAndSave();
  });

  it("tablet renders only the compact items table and saves the order", () => {
    setViewport(768);
    renderOrderEdit();
    expect(screen.getByTestId("order-items-table")).toBeTruthy();
    expect(screen.queryByTestId("order-items-cards")).toBeNull();
    expectItemsAndSave();
  });

  it("mobile renders only item cards and saves the order", () => {
    setViewport(390);
    renderOrderEdit();
    expect(screen.getByTestId("order-items-cards")).toBeTruthy();
    expect(screen.queryByTestId("order-items-table")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("order-item-card").length).toBe(2);
    expectItemsAndSave();
  });

  it("renders localized labels, direction and currency in French and English", () => {
    localStorage.setItem("ordream:locale", "fr");
    const { unmount } = render(
      <LanguageProvider>
        <OrderEdit />
      </LanguageProvider>
    );
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Modifier la commande"
    );
    expect(
      screen.getByRole("button", { name: "Enregistrer les modifications" })
    ).toBeTruthy();
    const priceFr = `${new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 2 }).format(1500)} DZD`;
    expect(
      screen.getAllByText(
        content => content.replace(/\s+/g, " ") === priceFr.replace(/\s+/g, " ")
      ).length
    ).toBeGreaterThan(0);
    expect(screen.getByRole("option", { name: "Livrée" })).toBeTruthy();
    unmount();

    localStorage.setItem("ordream:locale", "en");
    render(
      <LanguageProvider>
        <OrderEdit />
      </LanguageProvider>
    );
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Edit order #ABD-000005"
    );
    expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
    expect(screen.getAllByText("1,500 DZD").length).toBeGreaterThan(0);
    expect(screen.getByRole("option", { name: "Delivered" })).toBeTruthy();
  });
});
