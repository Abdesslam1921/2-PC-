/* @vitest-environment jsdom */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgentForShip from "./AgentForShip";
import { LanguageProvider } from "@/i18n/LanguageContext";

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
  syncAll: vi.fn(),
  deleteOne: vi.fn(),
  deleteMany: vi.fn(),
  sendMedia: vi.fn(),
  invalidate: vi.fn(),
  confirm: vi.fn(),
  fetch: vi.fn(),
}));

const orders = [
  {
    id: 21,
    orderNumber: "AGT-000021",
    customerName: "محمد أمين",
    customerPhone: "0550000000",
    total: "3600.00",
    fulfillmentStatus: "at_carrier",
    carrierTracking: "EC888001",
    carrierStatus: "in_transit",
    carrierStatusUpdatedAt: new Date("2026-12-20T10:00:00Z"),
    items: [{ productId: 7, title: "منتج تجريبي", quantity: 2 }],
  },
  {
    id: 22,
    orderNumber: "AGT-000022",
    customerName: "سارة",
    customerPhone: "0660000000",
    total: "1800.00",
    fulfillmentStatus: "returned",
    carrierTracking: "EC888002",
    carrierStatus: "return_received",
    carrierStatusUpdatedAt: new Date("2026-12-21T10:00:00Z"),
    items: [{ productId: 7, title: "منتج تجريبي", quantity: 1 }],
  },
  {
    id: 23,
    orderNumber: "AGT-000023",
    customerName: "غير مرفوع",
    customerPhone: "0770000000",
    total: "900.00",
    fulfillmentStatus: "new",
    carrierTracking: null,
    carrierStatus: null,
    carrierStatusUpdatedAt: null,
    items: [{ productId: 7, title: "منتج تجريبي", quantity: 1 }],
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    callCenter: {
      syncOrderStatus: {
        useMutation: () => ({
          mutate: mocks.sync,
          isPending: false,
          variables: undefined,
        }),
      },
      syncAllOrderStatuses: {
        useMutation: () => ({ mutate: mocks.syncAll, isPending: false }),
      },
      deleteArchivedOrder: {
        useMutation: () => ({ mutate: mocks.deleteOne, isPending: false }),
      },
      deleteOrders: {
        useMutation: () => ({ mutate: mocks.deleteMany, isPending: false }),
      },
      sendMediaToWhatsApp: {
        useMutation: () => ({
          mutate: mocks.sendMedia,
          mutateAsync: mocks.sendMedia,
          isPending: false,
        }),
      },
      dashboard: { invalidate: mocks.invalidate },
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

function containerFor(orderNumber: string) {
  const node = screen.getByText(orderNumber);
  const holder = node.closest("tr") ?? node.closest("article");
  expect(holder).toBeTruthy();
  return holder as HTMLElement;
}

function renderAgent() {
  localStorage.setItem("ordream:locale", "ar");
  return render(
    <LanguageProvider>
      <AgentForShip
      token="agent-token"
      orders={orders}
      products={[{ id: 7, title: "منتج تجريبي" }]}
      fullAccess
      />
    </LanguageProvider>
  );
}

async function runLayoutActions() {
  fireEvent.change(screen.getByDisplayValue("كل المنتجات"), {
    target: { value: "7" },
  });
  expect(screen.getByText("AGT-000021")).toBeTruthy();
  expect(screen.queryByText("AGT-000023")).toBeNull();
  expect(screen.getByText("2 قطعة")).toBeTruthy();
  expect(screen.getByText("EC888001")).toBeTruthy();
  expect(screen.getAllByText(/حالة المتجر:/).length).toBeGreaterThan(0);

  // Single sync.
  fireEvent.click(
    within(containerFor("AGT-000021")).getByRole("button", {
      name: "مزامنة",
    })
  );
  expect(mocks.sync).toHaveBeenCalledWith({
    token: "agent-token",
    orderId: 21,
  });

  // Channel media upload + caption + send.
  const row = containerFor("AGT-000021");
  const input = row.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [new File(["x"], "proof.png", { type: "image/png" })] },
  });
  fireEvent.change(
    within(row).getByPlaceholderText("أضف تعليقًا على الوسائط..."),
    { target: { value: "تأكيد الشحن" } }
  );
  mocks.confirm.mockReturnValueOnce(false);
  fireEvent.click(
    within(row).getByRole("button", { name: "إرسال إلى واتساب" })
  );
  expect(mocks.confirm).toHaveBeenCalledWith(
    expect.stringContaining("AGT-000021")
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.sendMedia).not.toHaveBeenCalled();
  fireEvent.click(
    within(row).getByRole("button", { name: "إرسال إلى واتساب" })
  );
  await vi.waitFor(() =>
    expect(mocks.sendMedia).toHaveBeenCalledWith({
      token: "agent-token",
      orderId: 21,
      mediaUrl: "/manus-storage/whatsapp-media-agent/proof.png",
      caption: "تأكيد الشحن",
    })
  );

  // Sync all.
  fireEvent.click(screen.getAllByRole("button", { name: /مزامنة الكل/ })[0]);
  expect(mocks.syncAll).toHaveBeenCalledWith({ token: "agent-token" });

  // Archive + confirmed delete.
  mocks.confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole("button", { name: /الأرشيف/ }));
  expect(screen.getByText("AGT-000022")).toBeTruthy();
  const archiveRow = containerFor("AGT-000022");
  fireEvent.click(within(archiveRow).getByRole("button", { name: "حذف" }));
  expect(mocks.deleteOne).not.toHaveBeenCalled();
  fireEvent.click(within(archiveRow).getByRole("button", { name: "حذف" }));
  expect(mocks.deleteOne).toHaveBeenCalledWith({
    token: "agent-token",
    orderId: 22,
  });

  fireEvent.click(screen.getByRole("button", { name: /حذف الكل/ }));
  expect(mocks.deleteMany).toHaveBeenCalledWith({
    token: "agent-token",
    orderIds: [22],
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.confirm.mockReturnValue(true);
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      url: "/manus-storage/whatsapp-media-agent/proof.png",
    }),
  });
  vi.stubGlobal("confirm", mocks.confirm);
  vi.stubGlobal("fetch", mocks.fetch);
  setViewport(1440);
});

afterEach(() => cleanup());

describe("AgentForShip", () => {
  it("desktop renders only the full table and executes every action", async () => {
    renderAgent();
    expect(screen.getByTestId("agent-forship-table")).toBeTruthy();
    expect(screen.queryByTestId("agent-forship-cards")).toBeNull();
    expect(screen.getByRole("columnheader", { name: "آخر تحديث" })).toBeTruthy();
    await runLayoutActions();
  });

  it("tablet renders only the compact table with the date merged in the order cell", async () => {
    setViewport(768);
    renderAgent();
    expect(screen.getByTestId("agent-forship-table")).toBeTruthy();
    expect(screen.queryByTestId("agent-forship-cards")).toBeNull();
    expect(
      screen.queryByRole("columnheader", { name: "آخر تحديث" })
    ).toBeNull();
    expect(screen.getAllByRole("columnheader").map(h => h.textContent)).toEqual([
      "الطلب",
      "المنتجات",
      "شركة الشحن",
      "الحالة",
      "إجراء",
    ]);
    await runLayoutActions();
  });

  it("mobile renders only cards with 44px touch targets and executes every action", async () => {
    setViewport(390);
    renderAgent();
    expect(screen.getByTestId("agent-forship-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("agent-forship-card").length).toBe(1);

    const card = containerFor("AGT-000021");
    const syncButton = within(card).getByRole("button", { name: "مزامنة" });
    expect(syncButton.className).toContain("min-h-11");
    expect(syncButton.className).toContain("w-full");

    await runLayoutActions();
    const archiveCard = containerFor("AGT-000022");
    expect(
      within(archiveCard).getByRole("button", { name: "حذف" }).className
    ).toContain("min-h-11");
  });
});
