/* @vitest-environment jsdom */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CallCenter from "./CallCenter";
import {
  CALL_CENTER_ACTION_TTL_MS,
  outboxStorageKey,
  type CallCenterOutboxEntry,
} from "./callCenterOutbox";

type MockOrder = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: string;
  fulfillmentStatus: string;
  updatedAt: string;
};

const mocks = vi.hoisted(() => ({
  invalidate: vi.fn(),
  navigate: vi.fn(),
  fetch: vi.fn(() => Promise.resolve({ ok: true, status: 200 })),
  orders: [] as MockOrder[],
}));

const token = "a".repeat(40);
const agentId = 5;
const orderUpdatedAt = "2026-12-24T10:00:00.000Z";

const makeOrder = (overrides: Partial<MockOrder> = {}): MockOrder => ({
  id: 7,
  orderNumber: "ABD-000007",
  customerName: "سارة ب.",
  customerPhone: "0661998877",
  total: "8400.00",
  fulfillmentStatus: "new",
  updatedAt: orderUpdatedAt,
  ...overrides,
});

function outboxEntries(): CallCenterOutboxEntry[] {
  const raw = localStorage.getItem(outboxStorageKey(agentId));
  return raw ? (JSON.parse(raw) as CallCenterOutboxEntry[]) : [];
}

function fetchBody(callIndex = 0) {
  const [, init] = mocks.fetch.mock.calls[callIndex] as unknown as [
    string,
    RequestInit,
  ];
  return JSON.parse(String(init.body)) as {
    json: {
      token: string;
      orderId: number;
      fulfillmentStatus: string;
      expectedStatus: string;
      expectedUpdatedAt: string;
      actionId: string;
      ageMs: number;
    };
  };
}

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
              id: agentId,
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
    localStorage.setItem("ordream:locale", "ar");
    mocks.orders = [makeOrder()];
    mocks.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200 })
    ) as unknown as typeof mocks.fetch;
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

  it("mobile quick actions ask for confirmation, save locally, and defer 10 seconds", async () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);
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
    expect(mocks.fetch).not.toHaveBeenCalled();

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    expect(screen.getByRole("status").textContent).toContain("تأكيد");
    expect(screen.getByRole("status").textContent).toContain("محفوظ على الجهاز");
    expect(outboxEntries()).toHaveLength(1);
    expect(outboxEntries()[0]).toMatchObject({
      orderId: 7,
      expectedStatus: "new",
      targetStatus: "confirmed",
      expectedUpdatedAt: orderUpdatedAt,
    });
    expect(mocks.fetch).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(9_000);
    });
    expect(mocks.fetch).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const firstCall = fetchBody(0);
    expect(firstCall.json).toMatchObject({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
    });
    expect(typeof firstCall.json.actionId).toBe("string");
    expect(firstCall.json.ageMs).toBeGreaterThanOrEqual(0);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(outboxEntries()).toHaveLength(0);

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "processing" },
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    expect(fetchBody(1).json).toMatchObject({
      token,
      orderId: 7,
      fulfillmentStatus: "processing",
      expectedStatus: "new",
    });
  });

  it("cancel and no-answer quick actions require confirmation too", () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);

    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000007" })
    );
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "سيُلغى الطلب"
    );
    expect(mocks.fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "لم يرد الطلب ABD-000007" })
    );
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "الزبون لا يرد"
    );
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("undo deletes the locally saved action without sending", () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);

    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء" }));
    expect(screen.getByRole("status").textContent).toContain("إلغاء");
    expect(outboxEntries()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "تراجع" }));
    expect(screen.queryByRole("status")).toBeNull();
    expect(outboxEntries()).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(mocks.fetch).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("flushes a pending action on pagehide exactly once with keepalive", () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);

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
    const [url, init] = mocks.fetch.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("/api/trpc/callCenter.updateOrderStatus");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "include",
      keepalive: true,
    });
    expect(fetchBody(0).json).toMatchObject({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
    });

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("flushes a pending action when the tab becomes hidden", () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);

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
    expect(fetchBody(0).json.fulfillmentStatus).toBe("cancelled");
  });

  it("flushes a pending action when the card unmounts", () => {
    setViewport(390);
    const { unmount } = render(<LanguageProvider><CallCenter /></LanguageProvider>);

    fireEvent.click(
      screen.getByRole("button", { name: "لم يرد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، لم يرد" }));

    unmount();
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(fetchBody(0).json).toMatchObject({
      token,
      orderId: 7,
      fulfillmentStatus: "customer_unresponsive",
    });
  });

  it("keeps pending actions on different orders independent", async () => {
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
    render(<LanguageProvider><CallCenter /></LanguageProvider>);

    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    fireEvent.click(
      screen.getByRole("button", { name: "إلغاء الطلب ABD-000008" })
    );
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء" }));
    expect(outboxEntries()).toHaveLength(2);

    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });

    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    const ids = [
      fetchBody(0).json,
      fetchBody(1).json,
    ].map(body => `${body.orderId}:${body.fulfillmentStatus}`);
    expect(ids.sort()).toEqual(["7:confirmed", "8:cancelled"]);
  });

  it("survives reload, keeps the outbox entry on network errors, and resends online", async () => {
    const now = Date.now();
    const entry: CallCenterOutboxEntry = {
      actionId: "reload-action-1",
      orderId: 7,
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
      targetStatus: "confirmed",
      createdAt: now,
      expiresAt: now + CALL_CENTER_ACTION_TTL_MS,
      attempts: 0,
      nextAttemptAt: now,
    };
    localStorage.setItem(outboxStorageKey(agentId), JSON.stringify([entry]));
    mocks.fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true, status: 200 }) as unknown as typeof mocks.fetch;
    vi.stubGlobal("fetch", mocks.fetch);

    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
    expect(outboxEntries()).toHaveLength(1);
    expect(outboxEntries()[0].attempts).toBe(1);

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(outboxEntries()).toHaveLength(0));
  });

  it("removes the entry and shows a conflict message on 409", async () => {
    const now = Date.now();
    const entry: CallCenterOutboxEntry = {
      actionId: "conflict-action-1",
      orderId: 7,
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
      targetStatus: "confirmed",
      createdAt: now,
      expiresAt: now + CALL_CENTER_ACTION_TTL_MS,
      attempts: 0,
      nextAttemptAt: now,
    };
    localStorage.setItem(outboxStorageKey(agentId), JSON.stringify([entry]));
    mocks.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: { message: "تغيّرت حالة الطلب. حدّث القائمة وأعد المحاولة." },
      }),
    }) as unknown as typeof mocks.fetch;
    vi.stubGlobal("fetch", mocks.fetch);

    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("cc-outbox-result").textContent).toContain(
        "تغيّرت حالة الطلب"
      )
    );
    expect(outboxEntries()).toHaveLength(0);
    expect(mocks.invalidate).toHaveBeenCalled();
  });

  it("keeps the entry and asks for login on 401", async () => {
    const now = Date.now();
    const entry: CallCenterOutboxEntry = {
      actionId: "session-action-1",
      orderId: 7,
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
      targetStatus: "confirmed",
      createdAt: now,
      expiresAt: now + CALL_CENTER_ACTION_TTL_MS,
      attempts: 0,
      nextAttemptAt: now,
    };
    localStorage.setItem(outboxStorageKey(agentId), JSON.stringify([entry]));
    mocks.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "Unauthorized" } }),
    }) as unknown as typeof mocks.fetch;
    vi.stubGlobal("fetch", mocks.fetch);

    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("cc-outbox-result").textContent).toContain(
        "أعد تسجيل الدخول"
      )
    );
    expect(outboxEntries()).toHaveLength(1);
  });

  it("never stores customer data or the session token inside the outbox", () => {
    setViewport(390);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب ABD-000007" })
    );
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "نعم، تأكيد" }));
    const raw = localStorage.getItem(outboxStorageKey(agentId)) ?? "";
    expect(raw).toContain("expectedUpdatedAt");
    expect(raw).not.toContain("سارة");
    expect(raw).not.toContain("0661998877");
    expect(raw).not.toContain("ABD-000007");
    expect(raw).not.toContain(token);
    expect(localStorage.getItem(outboxStorageKey(agentId + 1))).toBeNull();
  });

  it("desktop renders only the table and updates through the status select", () => {
    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    expect(screen.getByTestId("cc-orders-table")).toBeTruthy();
    expect(screen.queryByTestId("cc-orders-cards")).toBeNull();

    const phone = screen.getByRole("link", {
      name: "اتصال بالعميل سارة ب.",
    });
    expect(phone.getAttribute("href")).toBe("tel:0661998877");

    fireEvent.change(screen.getByLabelText("تحديث حالة ABD-000007"), {
      target: { value: "confirmed" },
    });
    expect(mocks.fetch).toHaveBeenCalledWith(
      "/api/trpc/callCenter.updateOrderStatus",
      expect.objectContaining({ method: "POST" })
    );
    expect(fetchBody(0).json).toMatchObject({
      token,
      orderId: 7,
      fulfillmentStatus: "confirmed",
      expectedStatus: "new",
      expectedUpdatedAt: orderUpdatedAt,
    });
  });

  it("tablet also renders the table only", () => {
    setViewport(768);
    render(<LanguageProvider><CallCenter /></LanguageProvider>);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByTestId("cc-orders-cards")).toBeNull();
  });
});
