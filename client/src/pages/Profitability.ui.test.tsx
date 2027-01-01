// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Profitability from "./Profitability";
import { LanguageProvider } from "@/i18n/LanguageContext";

const { state } = vi.hoisted(() => {
  const state = {
    campaigns: [] as Array<{
      campaignId: string;
      campaignName: string;
      productId: number | null;
    }>,
    products: [] as Array<{ id: number; title: string }>,
    report: {
      byProduct: [] as any[],
      byCampaign: [] as any[],
      byOrder: [] as any[],
    },
    saveLinks: vi.fn(),
    startOAuth: vi.fn(),
  };
  return { state };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    profitability: {
      report: {
        useQuery: () => ({
          data: {
            totals: {
              trueProfit: "0.00",
              revenue: "0.00",
              totalCost: "0.00",
              profitMargin: "0.00%",
              adSpend: "0.00",
              cpa: "0.00",
              roas: "0.00",
            },
            counts: {
              deliveredOrders: 0,
              returnedOrders: 0,
              pendingOrders: 0,
              excludedOrders: 0,
            },
            byProduct: state.report.byProduct,
            byCampaign: state.report.byCampaign,
            byOrder: state.report.byOrder,
            meta: { syncedCampaigns: 0, syncedInsights: 0 },
          },
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      settings: {
        useQuery: () => ({
          data: { usdToDzdRate: "135.00", includePendingOrders: false },
          refetch: vi.fn(),
        }),
      },
      metaAccounts: {
        useQuery: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
      },
      campaignLinks: {
        useQuery: () => ({
          data: state.campaigns,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      saveCampaignLinks: {
        useMutation: () => ({ mutate: state.saveLinks, isPending: false }),
      },
      saveSettings: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      saveMetaAccount: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      removeMetaAccount: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      syncMetaAccount: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      analyzeCampaigns: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    products: {
      list: { useQuery: () => ({ data: state.products, isLoading: false }) },
    },
    mediaBuying: {
      startOAuth: {
        useMutation: () => ({ mutate: state.startOAuth, isPending: false }),
      },
    },
  },
}));

vi.mock("@/components/PageIntro", () => ({
  PageIntro: ({
    title,
    action,
  }: {
    title: string;
    action: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {action}
    </header>
  ),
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

const reportRows = {
  byProduct: [
    {
      productId: 1,
      title: "منتج تجريبي",
      quantity: 3,
      revenue: "7500.00",
      adSpend: "900.00",
      totalCost: "4100.00",
      trueProfit: "2500.00",
    },
  ],
  byCampaign: [
    {
      campaignId: "23847564390751",
      campaignName: "حملة المنتج الأول",
      source: "order+meta",
      orders: 4,
      adSpend: "900.00",
      purchases: 3,
      trueProfit: "2500.00",
      roas: "2.78",
    },
  ],
  byOrder: [
    {
      orderId: 9,
      orderNumber: "ABD-000009",
      status: "delivered",
      campaign: "حملة المنتج الأول",
      revenue: "2500.00",
      totalCost: "1500.00",
      trueProfit: "1000.00",
    },
  ],
};

function expectReportValues() {
  expect(screen.getAllByText("منتج تجريبي").length).toBeGreaterThan(0);
  expect(screen.getAllByText("حملة المنتج الأول").length).toBeGreaterThan(0);
  expect(screen.getAllByText("ABD-000009").length).toBeGreaterThan(0);
  expect(screen.getAllByText("2500.00 دج").length).toBeGreaterThan(0);
}

describe("Profitability", () => {
  beforeEach(() => {
  localStorage.setItem("ordream:locale", "ar");
    state.campaigns = [];
    state.products = [];
    state.report = { byProduct: [], byCampaign: [], byOrder: [] };
    state.saveLinks.mockClear();
    state.startOAuth.mockClear();
    setViewport(1440);
  });

  afterEach(() => cleanup());

  it("starts Meta OAuth from the primary connection button", () => {
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    fireEvent.click(
      screen.getByRole("button", { name: "ربط حساب Meta عبر Facebook" })
    );
    expect(state.startOAuth).toHaveBeenCalledTimes(1);
  });

  it("explains that campaigns must be synced before linking appears", () => {
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    expect(screen.getByText("ربط الحملة الإعلانية بالمنتج")).toBeTruthy();
    expect(screen.getByText(/لا توجد حملات بعد/)).toBeTruthy();
  });

  it("links a synced campaign to its product and saves the mapping", () => {
    state.campaigns = [
      {
        campaignId: "23847564390751",
        campaignName: "حملة المنتج الأول",
        productId: null,
      },
    ];
    state.products = [{ id: 42, title: "منتج تجريبي" }];
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    fireEvent.change(
      screen.getByLabelText("المنتج المرتبط بالحملة حملة المنتج الأول"),
      { target: { value: "42" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "حفظ الربط" }));
    expect(state.saveLinks).toHaveBeenCalledWith({
      links: [{ campaignId: "23847564390751", productId: 42 }],
    });
  });

  it("desktop renders the three full analytics tables", () => {
    state.report = reportRows;
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    expect(screen.getByTestId("profit-by-product-table")).toBeTruthy();
    expect(screen.getByTestId("profit-by-campaign-table")).toBeTruthy();
    expect(screen.getByTestId("profit-by-order-table")).toBeTruthy();
    expect(screen.queryByTestId("profit-by-product-cards")).toBeNull();
    expectReportValues();
  });

  it("tablet renders compact tables with merged secondary fields", () => {
    setViewport(768);
    state.report = reportRows;
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    expect(screen.getByTestId("profit-by-product-table")).toBeTruthy();
    expect(screen.getByTestId("profit-by-campaign-table")).toBeTruthy();
    expect(screen.getByTestId("profit-by-order-table")).toBeTruthy();
    expect(screen.queryByTestId("profit-by-product-cards")).toBeNull();
    expect(screen.getByText("الكمية: 3")).toBeTruthy();
    expect(screen.getByText("النتائج: 3")).toBeTruthy();
    expect(screen.getByText("delivered · حملة المنتج الأول")).toBeTruthy();
    expectReportValues();
  });

  it("mobile renders cards for all three analytics tables", () => {
    setViewport(390);
    state.report = reportRows;
    render(<LanguageProvider><Profitability /></LanguageProvider>);
    expect(screen.getByTestId("profit-by-product-cards")).toBeTruthy();
    expect(screen.getByTestId("profit-by-campaign-cards")).toBeTruthy();
    expect(screen.getByTestId("profit-by-order-cards")).toBeTruthy();
    expect(screen.queryByTestId("profit-by-product-table")).toBeNull();
    expect(screen.queryByTestId("profit-by-campaign-table")).toBeNull();
    expect(screen.queryByTestId("profit-by-order-table")).toBeNull();
    expectReportValues();
  });
});
