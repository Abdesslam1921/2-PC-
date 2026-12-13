/* @vitest-environment jsdom */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CallCenter from "./CallCenter";

type MockOrder = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: string;
  fulfillmentStatus: string;
};

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  invalidate: vi.fn(),
  navigate: vi.fn(),
  fetch: vi.fn(() => Promise.resolve({ ok: true })),
  orders: [] as MockOrder[],
}));

const token = "a".repeat(40);

const makeOrder = (overrides: Partial<MockOrder> = {}): MockOrder => ({
  id: 7,
  orderNumber: "ABD-000007",
  customerName: "سارة ب.",
  customerPhone: "0661998877",
  total: "8400.00",
  fulfillmentStatus: "new",
  ...overrides,
});

vi.mock("wouter", () => ({
  useLocation: () => ["/call-center/agent", mocks.navigate],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    callCenter: {
      dashboard: {
        useQuery: () => ({
          isError: false,
          data: {
            agent: {
              name: "سارة",
              fullAccess: true,
              compensationMode: "all_orders",
              rate: "100.00",
            },
            stats: {
              total: 1,
              new: 1,
              confirmed: 0,
              shipped: 0,
              cancelled: 0,
              eligibleOrders: 0,
              estimatedCompensation: 0,
            },
            products: [],
            orders: mocks.orders,
          },
        }),
      },
      updateOrderStatus: {
        useMutation: () => ({
          mutate: mocks.update,
          isPending: false,
          variables: null,
        }),
      },
    },
    useUtils: () => ({
      callCenter: { dashboard: { invalidate: mocks.invalidate } },
    }),
  },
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

describe("Call Center agent orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.orders = [makeOrder()];
    vi.stubGlobal("fetch", mocks.fetch);
    localStorage.setItem("abdou_call_center_token", token);
    setViewport(1440);
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
  });

  it("mobile quick actions ask for confirmation and defer the change for 10 seconds", () => {
    setViewport(390);
    render(<CallCenter />);
    expect(screen.getByTestId("cc-orders-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();

    const phone = screen.getByRole("link", {
      name: "اتصال بالعميل سارة ب.",
    });
    expect(phone.getAttribute("href")).toBe("tel:0661998877");

    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب ABD-000007" })
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    expect(screen.getByRole("status").textContent).toContain("تأكيد");
    expect(mocks.update).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(mocks.update).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
    });

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "processing" },
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "processing",
    });
  });

  it("cancel and no-answer quick actions require confirmation too", () => {
    setViewport(390);
    render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000007" })
    );
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "سيُلغى الطلب"
    );
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "لم يرد الطلب ABD-000007" })
    );
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "الزبون لا يرد"
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("undo cancels the scheduled quick action", () => {
    setViewport(390);
    render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء" }));
    expect(screen.getByRole("status").textContent).toContain("إلغاء");

    fireEvent.click(screen.getByRole("button", { name: "تراجع" }));
    expect(screen.queryByRole("status")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(mocks.update).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("flushes a pending action on pagehide exactly once", () => {
    setViewport(390);
    render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    expect(mocks.fetch).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = mocks.fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/trpc/callCenter.updateOrderStatus");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "include",
      keepalive: true,
    });
    expect(JSON.parse(String(init.body))).toEqual({
      json: { token, orderId: 7, fulfillmentStatus: "confirmed" },
    });

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("flushes a pending action when the tab becomes hidden", () => {
    setViewport(390);
    render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء" }));

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const [, init] = mocks.fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      json: { token, orderId: 7, fulfillmentStatus: "cancelled" },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("flushes a pending action when the card unmounts", () => {
    setViewport(390);
    const { unmount } = render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "لم يرد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، لم يرد" }));

    unmount();
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const [, init] = mocks.fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      json: {
        token,
        orderId: 7,
        fulfillmentStatus: "customer_unresponsive",
      },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("keeps pending actions on different orders independent", () => {
    mocks.orders = [
      makeOrder(),
      makeOrder({
        id: 8,
        orderNumber: "ABD-000008",
        customerName: "عمر",
        customerPhone: "0770112233",
        total: "5000.00",
      }),
    ];
    setViewport(390);
    render(<CallCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000008" })
    );
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء" }));

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
    });
    expect(mocks.update).toHaveBeenCalledWith({
      token,
      orderId: 8,
      fulfillmentStatus: "cancelled",
    });
  });

  it("desktop renders only the table and updates through the status select", () => {
    render(<CallCenter />);
    expect(screen.getByTestId("cc-orders-table")).toBeTruthy();
    expect(screen.queryByTestId("cc-orders-cards")).toBeNull();

    const phone = screen.getByRole("link", {
      name: "اتصال بالعميل سارة ب.",
    });
    expect(phone.getAttribute("href")).toBe("tel:0661998877");

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "confirmed" },
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
    });

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "cancelled" },
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "cancelled",
    });

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "customer_unresponsive" },
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      token,
      orderId: 7,
      fulfillmentStatus: "customer_unresponsive",
    });
  });

  it("tablet also renders the table only", () => {
    setViewport(768);
    render(<CallCenter />);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByTestId("cc-orders-cards")).toBeNull();
  });
});
