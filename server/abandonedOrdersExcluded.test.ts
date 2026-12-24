import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  metaAdAccounts,
  metaAdInsights,
  metaCampaigns,
  profitabilityCampaignLinks,
  profitabilitySettings,
  storeOrderItems,
  storeOrders,
} from "../drizzle/schema";
import { computeWilayaConversionRows, summarizeDashboardStats } from "./db";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));

vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  getDb: mocks.getDb,
}));

import { getProfitabilityReport } from "./profitabilityReport";

const now = new Date("2026-12-24T12:00:00Z");

function orderRow(overrides: Record<string, unknown>) {
  return {
    id: 1,
    storeId: 7,
    orderNumber: "ABD-000001",
    fulfillmentStatus: "delivered",
    total: "3000.00",
    customerPhone: "0550000001",
    createdAt: now,
    adSpendAllocatedDzd: "0.00",
    deliveryCostSnapshot: "0.00",
    metaCampaignId: null,
    utmCampaign: null,
    wilaya: "الجزائر",
    wilayaCode: "16",
    carrierStatusUpdatedAt: null,
    ...overrides,
  };
}

function itemRow(overrides: Record<string, unknown>) {
  return {
    orderId: 1,
    productId: 5,
    title: "منتج",
    quantity: 1,
    lineTotal: "3000.00",
    productCostSnapshot: "500.00",
    packagingCostSnapshot: "20.00",
    procurementDeliveryCostSnapshot: "50.00",
    returnCostSnapshot: "0.00",
    returnDeliveryFreeSnapshot: false,
    confirmationSource: null,
    normalConfirmationCostSnapshot: null,
    deliveredConfirmationCostSnapshot: null,
    ...overrides,
  };
}

function fakeDb(queues: Map<object, unknown[][]>) {
  return {
    select: () => {
      let table: object | null = null;
      const builder: any = {
        from(t: object) {
          table = t;
          return builder;
        },
        where() {
          return builder;
        },
        orderBy() {
          return builder;
        },
        limit() {
          return builder;
        },
        then(
          resolve: (value: unknown) => unknown,
          reject: (reason: unknown) => unknown
        ) {
          const queue = table ? (queues.get(table) ?? []) : [];
          const value = queue.length ? queue.shift() : [];
          return Promise.resolve(value).then(resolve, reject);
        },
      };
      return builder;
    },
  };
}

describe("abandoned orders are excluded from stats and profitability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dashboard stats ignore abandoned orders while reporting abandonedCount", () => {
    const abandoned = orderRow({
      id: 10,
      fulfillmentStatus: "abandoned",
      total: "9000.00",
      customerPhone: "0551111111",
    });
    const delivered = orderRow({
      id: 11,
      fulfillmentStatus: "delivered",
      total: "3000.00",
      customerPhone: "0550000001",
    });
    const cancelled = orderRow({
      id: 12,
      fulfillmentStatus: "cancelled",
      total: "4000.00",
      customerPhone: "0660000002",
    });

    const stats = summarizeDashboardStats(
      [abandoned, delivered, cancelled] as never,
      [
        { id: 1, status: "active" },
        { id: 2, status: "draft" },
      ],
      now
    );

    expect(stats.abandonedCount).toBe(1);
    expect(stats.ordersCount).toBe(2);
    expect(stats.customersCount).toBe(2);
    expect(stats.salesThisMonth).toBe("3000.00");
    expect(stats.statusCounts).toEqual({ delivered: 1, cancelled: 1 });
    expect(stats.statusCounts.abandoned).toBeUndefined();
    expect(stats.recentOrders.map(order => order.id)).toEqual([11, 12]);
    for (const day of stats.salesByDay) {
      expect(Number(day.value)).toBeLessThanOrEqual(3000);
    }
  });

  it("wilaya conversion analytics ignore abandoned orders", () => {
    const abandoned = orderRow({
      id: 20,
      fulfillmentStatus: "abandoned",
      adSpendAllocatedDzd: "500.00",
      deliveryCostSnapshot: "400.00",
    });
    const delivered = orderRow({
      id: 21,
      fulfillmentStatus: "delivered",
      adSpendAllocatedDzd: "200.00",
      deliveryCostSnapshot: "300.00",
    });
    const items = [
      itemRow({
        orderId: 20,
        quantity: 2,
        lineTotal: "9000.00",
        productCostSnapshot: "1000.00",
      }),
      itemRow({
        orderId: 21,
        quantity: 1,
        lineTotal: "3000.00",
        productCostSnapshot: "500.00",
      }),
    ];

    const rows = computeWilayaConversionRows(
      [abandoned, delivered] as never,
      items as never
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      totalOrders: 1,
      conversionRate: 100,
      confirmationRate: 100,
      refusalRate: 0,
      averageOrderValue: 3000,
      cac: 200,
    });
  });

  it("profitability report excludes abandoned orders even with pending orders included", async () => {
    const abandoned = orderRow({
      id: 30,
      orderNumber: "ABD-000030",
      fulfillmentStatus: "abandoned",
      total: "9000.00",
      adSpendAllocatedDzd: "500.00",
      deliveryCostSnapshot: "400.00",
    });
    const delivered = orderRow({
      id: 31,
      orderNumber: "ABD-000031",
      fulfillmentStatus: "delivered",
      total: "3000.00",
      adSpendAllocatedDzd: "200.00",
      deliveryCostSnapshot: "300.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: true }]]],
      [storeOrders, [[abandoned, delivered]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 30,
              productId: 5,
              quantity: 2,
              lineTotal: "9000.00",
              productCostSnapshot: "1000.00",
            }),
          ],
          [
            itemRow({
              orderId: 31,
              productId: 5,
              quantity: 1,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[{ id: 1 }], [{ lastSyncedAt: null }]]],
      [metaAdInsights, [[]]],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.revenue).toBe("3000.00");
    expect(report.totals.adSpend).toBe("200.00");
    expect(report.totals.productCost).toBe("500.00");
    expect(report.totals.deliveryCost).toBe("300.00");
    expect(report.totals.trueProfit).toBe("1930.00");
    expect(report.counts.deliveredOrders).toBe(1);
    expect(report.counts.pendingOrders).toBe(0);
    expect(report.byOrder.map(row => row.orderId)).toEqual([31]);
    expect(report.byProduct).toHaveLength(1);
    expect(report.byProduct[0].quantity).toBe(1);
    expect(report.byProduct[0].revenue).toBe("3000.00");
    expect(report.byProduct[0].totalCost).toBe("770.00");
    expect(report.byProduct[0].trueProfit).toBe("2230.00");
  });
});
