/* @vitest-environment jsdom */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ForShip from "./ForShip";
import { LanguageProvider } from "@/i18n/LanguageContext";

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
  syncAll: vi.fn(),
  remove: vi.fn(),
  removeOne: vi.fn(),
  removeMany: vi.fn(),
  updateStatus: vi.fn(),
  invalidate: vi.fn(),
  sendMedia: vi.fn(),
  confirm: vi.fn(),
  fetch: vi.fn(),
  pendingOrderId: null as number | null,
}));

const activeOrders = [
  {
    id: 12,
    orderNumber: "ABD-000012",
    customerName: "محمد أمين",
    customerPhone: "0550000000",
    fulfillmentStatus: "at_carrier",
    carrierTracking: "EC123456",
    carrierStatus: "in_transit",
    carrierStatusUpdatedAt: new Date(),
    items: [{ productId: 7, title: "منتج تجريبي", quantity: 2 }],
  },
  {
    id: 14,
    orderNumber: "ABD-000014",
    customerName: "أمينة",
    customerPhone: "0770000000",
    fulfillmentStatus: "at_carrier",
    carrierTracking: "EC123458",
    carrierStatus: "picked",
    carrierStatusUpdatedAt: new Date(),
    items: [{ productId: 7, title: "منتج تجريبي", quantity: 1 }],
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orders: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: [
            {
              id: 11,
              orderNumber: "ABD-000011",
              customerName: "عميل جديد",
              customerPhone: "0551111111",
              fulfillmentStatus: "new",
              carrierTracking: null,
              carrierStatus: null,
              carrierStatusUpdatedAt: null,
              items: [{ productId: 7, title: "منتج تجريبي", quantity: 1 }],
            },
            ...activeOrders,
            {
              id: 13,
              orderNumber: "ABD-000013",
              customerName: "سارة",
              customerPhone: "0660000000",
              fulfillmentStatus: "returned",
              carrierTracking: "EC123457",
              carrierStatus: "return_received",
              carrierStatusUpdatedAt: new Date(),
              items: [{ productId: 7, title: "منتج تجريبي", quantity: 1 }],
            },
          ],
        }),
      },
      updateStatus: {
        useMutation: () => ({
          mutate: mocks.updateStatus,
          isPending: false,
          variables: undefined,
        }),
      },
      deleteArchived: {
        useMutation: () => ({ mutate: mocks.remove, isPending: false }),
      },
      delete: {
        useMutation: () => ({ mutate: mocks.removeOne, isPending: false }),
      },
      deleteMany: {
        useMutation: () => ({ mutate: mocks.removeMany, isPending: false }),
      },
    },
    products: {
      list: { useQuery: () => ({ data: [{ id: 7, title: "منتج تجريبي" }] }) },
    },
    delivery: {
      sendMediaToWhatsApp: {
        useMutation: () => ({
          mutate: mocks.sendMedia,
          mutateAsync: mocks.sendMedia,
          isPending: false,
        }),
      },
      syncEcotrackStatus: {
        useMutation: () => ({
          mutate: mocks.sync,
          isPending: mocks.pendingOrderId !== null,
          variables:
            mocks.pendingOrderId !== null
              ? { orderId: mocks.pendingOrderId }
              : undefined,
        }),
      },
      syncAllEcotrackStatuses: {
        useMutation: () => ({ mutate: mocks.syncAll, isPending: false }),
      },
    },
    useUtils: () => ({ orders: { list: { invalidate: mocks.invalidate } } }),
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

function containerFor(orderNumber: string) {
  const node = screen.getByText(orderNumber);
  const holder = node.closest("tr") ?? node.closest("article");
  expect(holder).toBeTruthy();
  return holder as HTMLElement;
}

async function runLayoutActions() {
  // Filter by product.
  fireEvent.change(screen.getByDisplayValue("كل المنتجات"), {
    target: { value: "7" },
  });
  expect(screen.getByText("ABD-000012")).toBeTruthy();
  expect(screen.queryByText("ABD-000011")).toBeNull();

  // Manual status edit.
  fireEvent.change(
    screen.getByLabelText("تعديل حالة الطلب ABD-000012"),
    { target: { value: "delivered" } }
  );
  expect(mocks.updateStatus).toHaveBeenCalledWith({
    orderId: 12,
    fulfillmentStatus: "delivered",
  });

  // Single sync.
  fireEvent.click(
    within(containerFor("ABD-000012")).getByRole("button", { name: "مزامنة" })
  );
  expect(mocks.sync).toHaveBeenCalledWith({ orderId: 12 });

  // Upload media + caption + send to WhatsApp.
  const row = containerFor("ABD-000012");
  const fileInput = row.querySelector(
    'input[type="file"]'
  ) as HTMLInputElement;
  expect(fileInput).toBeTruthy();
  fireEvent.change(fileInput, {
    target: {
      files: [
        new File(["img"], "proof.png", { type: "image/png" }),
      ],
    },
  });
  const caption = within(row).getByPlaceholderText(
    "أضف تعليقًا على الوسائط..."
  );
  fireEvent.change(caption, { target: { value: "ملاحظة الشحن" } });
  mocks.confirm.mockReturnValueOnce(false);
  fireEvent.click(
    within(row).getByRole("button", { name: "إرسال إلى واتساب" })
  );
  expect(mocks.confirm).toHaveBeenCalledWith(
    expect.stringContaining("ABD-000012")
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.sendMedia).not.toHaveBeenCalled();
  fireEvent.click(
    within(row).getByRole("button", { name: "إرسال إلى واتساب" })
  );
  await vi.waitFor(() =>
    expect(mocks.sendMedia).toHaveBeenCalledWith({
      orderId: 12,
      mediaUrl: "/manus-storage/whatsapp-media/proof.png",
      caption: "ملاحظة الشحن",
    })
  );

  // Sync all from page toolbar.
  fireEvent.click(screen.getAllByRole("button", { name: /مزامنة الكل/ })[0]);
  expect(mocks.syncAll).toHaveBeenCalledTimes(1);

  // Archive tab + confirmed single delete.
  mocks.confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole("button", { name: /الأرشيف/ }));
  expect(screen.getByText("ABD-000013")).toBeTruthy();
  const archiveRow = containerFor("ABD-000013");
  fireEvent.click(within(archiveRow).getByRole("button", { name: "حذف" }));
  expect(mocks.removeOne).not.toHaveBeenCalled();
  fireEvent.click(within(archiveRow).getByRole("button", { name: "حذف" }));
  expect(mocks.removeOne).toHaveBeenCalledWith({ orderId: 13 });

  // Delete all in archive requires confirmation.
  fireEvent.click(screen.getByRole("button", { name: /حذف الكل/ }));
  expect(mocks.removeMany).toHaveBeenCalledWith({ orderIds: [13] });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem("ordream:locale", "ar");
  mocks.pendingOrderId = null;
  mocks.confirm.mockReturnValue(true);
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      url: "/manus-storage/whatsapp-media/proof.png",
    }),
  });
  vi.stubGlobal("confirm", mocks.confirm);
  vi.stubGlobal("fetch", mocks.fetch);
  document.cookie = "session=test-session-token; path=/";
  setViewport(1440);
});

afterEach(() => {
  cleanup();
});

describe("ForShip", () => {
  it("desktop renders only the full table and runs every action", async () => {
    render(<LanguageProvider><ForShip /></LanguageProvider>);
    expect(screen.getByTestId("forship-table")).toBeTruthy();
    expect(screen.queryByTestId("forship-cards")).toBeNull();
    expect(screen.getByText("2 قطعة")).toBeTruthy();
    expect(screen.getByText("EC123456")).toBeTruthy();
    expect(screen.getAllByText(/حالة الشركة:/).length).toBeGreaterThan(0);
    await runLayoutActions();
  });

  it("tablet renders only the compact table with equivalent fields and actions", async () => {
    setViewport(768);
    render(<LanguageProvider><ForShip /></LanguageProvider>);
    expect(screen.getByTestId("forship-table")).toBeTruthy();
    expect(screen.queryByTestId("forship-cards")).toBeNull();
    expect(screen.getAllByRole("columnheader").map(h => h.textContent)).toEqual([
      "الطلب",
      "المنتجات",
      "شركة الشحن",
      "الحالة",
      "آخر تحديث",
      "إجراء",
    ]);
    await runLayoutActions();
  });

  it("mobile renders only cards with 44px touch targets and runs every action", async () => {
    setViewport(390);
    render(<LanguageProvider><ForShip /></LanguageProvider>);
    expect(screen.getByTestId("forship-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByTestId("forship-table")).toBeNull();
    expect(screen.getAllByTestId("forship-card").length).toBe(2);
    expect(screen.getByText("2 قطعة")).toBeTruthy();

    const card = containerFor("ABD-000012");
    const select = within(card).getByLabelText("تعديل حالة الطلب ABD-000012");
    expect(select.className).toContain("h-11");
    for (const button of within(card).getAllByRole("button")) {
      if (button.textContent?.includes("مزامنة")) {
        expect(button.className).toContain("min-h-11");
      }
    }

    await runLayoutActions();
    const archiveCard = containerFor("ABD-000013");
    const deleteButton = within(archiveCard).getByRole("button", {
      name: "حذف",
    });
    expect(deleteButton.className).toContain("min-h-11");
  });

  it("spins only the sync button of the order being synced", () => {
    mocks.pendingOrderId = 12;
    const { rerender } = render(<LanguageProvider><ForShip /></LanguageProvider>);
    rerender(<LanguageProvider><ForShip /></LanguageProvider>);
    const row12 = containerFor("ABD-000012");
    const row14 = containerFor("ABD-000014");
    expect(
      within(row12).getByRole("button", { name: "مزامنة" }).hasAttribute(
        "disabled"
      )
    ).toBe(true);
    expect(
      within(row14).getByRole("button", { name: "مزامنة" }).hasAttribute(
        "disabled"
      )
    ).toBe(false);
    expect(
      within(row12)
        .getByRole("button", { name: "مزامنة" })
        .querySelector(".animate-spin")
    ).toBeTruthy();
    expect(
      within(row14)
        .getByRole("button", { name: "مزامنة" })
        .querySelector(".animate-spin")
    ).toBeNull();
  });
});
