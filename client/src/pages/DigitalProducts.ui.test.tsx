/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DigitalProducts from "./DigitalProducts";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  confirm: vi.fn(),
  dialog: vi.fn(),
  regenerate: vi.fn(),
}));

const orders = [
  {
    id: 31,
    orderNumber: "DIG-000031",
    customerName: "زبون بانتظار الدفع",
    customerEmail: "pending@example.com",
    total: "1200.00",
    currency: "دج",
    paymentStatus: "pending",
    createdAt: new Date("2026-12-20T10:00:00Z"),
  },
  {
    id: 32,
    orderNumber: "DIG-000032",
    customerName: "زبون مدفوع",
    customerEmail: "paid@example.com",
    total: "2500.00",
    currency: "دج",
    paymentStatus: "paid",
    createdAt: new Date("2026-12-21T10:00:00Z"),
  },
];

vi.mock("wouter", () => ({
  useLocation: () => ["/digital-products", mocks.navigate],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    digital: {
      products: { useQuery: () => ({ data: [] }) },
      orders: { useQuery: () => ({ data: orders, refetch: vi.fn() }) },
      stats: { useQuery: () => ({ data: { downloads: 3 }, refetch: vi.fn() }) },
      confirmPayment: {
        useMutation: (options: any) => ({
          mutate: (input: any) => {
            mocks.confirm(input);
            options.onSuccess?.({
              orderId: input.orderId,
              emailStatus: "sent",
              links: [{ url: "/api/media/download?token=confirmed" }],
            });
          },
          isPending: false,
        }),
      },
      regenerateLinks: {
        useMutation: (options: any) => ({
          mutate: (input: any) => {
            mocks.regenerate(input);
            options.onSuccess?.({
              orderId: input.orderId,
              emailStatus: "sent",
              links: [{ url: "/api/media/download?token=regen" }],
            });
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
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

function cardFor(orderNumber: string) {
  const node = screen.getByText(orderNumber);
  const holder = node.closest("tr") ?? node.closest("article");
  expect(holder).toBeTruthy();
  return holder as HTMLElement;
}

async function runActions() {
  const pending = cardFor("DIG-000031");
  mocks.dialog.mockReturnValueOnce(false);
  fireEvent.click(
    within(pending).getByRole("button", {
      name: "تأكيد الدفع وإنشاء الرابط",
    })
  );
  expect(mocks.dialog).toHaveBeenCalledWith(
    expect.stringContaining("DIG-000031")
  );
  expect(mocks.confirm).not.toHaveBeenCalled();

  fireEvent.click(
    within(pending).getByRole("button", {
      name: "تأكيد الدفع وإنشاء الرابط",
    })
  );
  expect(mocks.confirm).toHaveBeenCalledWith({
    orderId: 31,
    baseUrl: window.location.origin,
  });

  const paid = cardFor("DIG-000032");
  fireEvent.click(
    within(paid).getByRole("button", { name: "استعادة رابط التنزيل" })
  );
  expect(mocks.regenerate).toHaveBeenCalledWith({
    orderId: 32,
    baseUrl: window.location.origin,
  });

  // OnSuccess stores the returned link for that order.
  const link = await screen.findByRole("link", { name: /رابط 1/ });
  expect(link.getAttribute("href")).toBe("/api/media/download?token=regen");
  expect(link.getAttribute("target")).toBe("_blank");

  fireEvent.click(screen.getByRole("button", { name: "رابط جديد" }));
  expect(mocks.regenerate).toHaveBeenCalledWith({
    orderId: 32,
    baseUrl: window.location.origin,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem("ordream:locale", "ar");
  mocks.dialog.mockReturnValue(true);
  vi.stubGlobal("confirm", mocks.dialog);
  setViewport(1440);
});

afterEach(() => cleanup());

describe("DigitalProducts orders table", () => {
  it("desktop renders only the full table and runs payment/link actions", async () => {
    render(<LanguageProvider><DigitalProducts /></LanguageProvider>);
    expect(screen.getByTestId("digital-orders-table")).toBeTruthy();
    expect(screen.queryByTestId("digital-orders-cards")).toBeNull();
    expect(screen.getAllByText("قيد الانتظار").length).toBeGreaterThan(0);
    expect(screen.getAllByText("مدفوع").length).toBeGreaterThan(0);
    expect(screen.getByText("pending@example.com")).toBeTruthy();
    await runActions();
  });

  it("tablet renders only the compact table with every column and action", async () => {
    setViewport(768);
    render(<LanguageProvider><DigitalProducts /></LanguageProvider>);
    expect(screen.getByTestId("digital-orders-table")).toBeTruthy();
    expect(screen.queryByTestId("digital-orders-cards")).toBeNull();
    expect(screen.getAllByRole("columnheader").map(h => h.textContent)).toEqual([
      "الطلب",
      "العميل",
      "الإجمالي",
      "الدفع",
      "الإجراء",
    ]);
    await runActions();
  });

  it("mobile renders only cards with 44px actions and runs every action", async () => {
    setViewport(390);
    render(<LanguageProvider><DigitalProducts /></LanguageProvider>);
    expect(screen.getByTestId("digital-orders-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("digital-order-card").length).toBe(2);

    for (const el of [
      within(cardFor("DIG-000031")).getByRole("button", {
        name: "تأكيد الدفع وإنشاء الرابط",
      }),
      within(cardFor("DIG-000032")).getByRole("button", {
        name: "استعادة رابط التنزيل",
      }),
    ]) {
      expect(el.className).toContain("min-h-11");
    }
    await runActions();
  });
});
