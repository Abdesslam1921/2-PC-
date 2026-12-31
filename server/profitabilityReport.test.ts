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
import { getProfitabilityReport } from "./profitabilityReport";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));

vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  getDb: mocks.getDb,
}));

import { getProfitabilityReport as _unused } from "./profitabilityReport";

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
    deliveryCostSnapshot: "400.00",
    deliveryFee: "400.00",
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

describe("profitability delivery cost net calculation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delivered order with delivery charged to customer: net delivery cost = 0", async () => {
    const order = orderRow({
      id: 10,
      fulfillmentStatus: "delivered",
      deliveryCostSnapshot: "400.00",
      deliveryFee: "400.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: false }]]],
      [storeOrders, [[order]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 10,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
              packagingCostSnapshot: "20.00",
              procurementDeliveryCostSnapshot: "50.00",
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[]]],
      [metaAdInsights, [[]]],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.deliveryCost).toBe("0.00");
    expect(report.totals.trueProfit).toBe("2430.00");
  });

  it("delivered order with free delivery: net delivery cost = full snapshot borne by merchant", async () => {
    const order = orderRow({
      id: 11,
      fulfillmentStatus: "delivered",
      deliveryCostSnapshot: "400.00",
      deliveryFee: "0.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: false }]]],
      [storeOrders, [[order]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 11,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
              packagingCostSnapshot: "20.00",
              procurementDeliveryCostSnapshot: "50.00",
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[]]],
      [metaAdInsights, [[]]],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.deliveryCost).toBe("400.00");
    expect(report.totals.trueProfit).toBe("2030.00");
  });

  it("returned order: productCost and procurementDeliveryCost are 0, deliveryCost is full snapshot", async () => {
    const order = orderRow({
      id: 12,
      fulfillmentStatus: "returned",
      deliveryCostSnapshot: "400.00",
      deliveryFee: "400.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: false }]]],
      [storeOrders, [[order]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 12,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
              packagingCostSnapshot: "20.00",
              procurementDeliveryCostSnapshot: "50.00",
              returnCostSnapshot: "200.00",
              returnDeliveryFreeSnapshot: false,
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[]]],
      [metaAdInsights, [[]]],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.productCost).toBe("0.00");
    expect(report.totals.procurementDeliveryCost).toBe("0.00");
    expect(report.totals.packagingCost).toBe("20.00");
    expect(report.totals.deliveryCost).toBe("400.00");
    expect(report.totals.returnCost).toBe("200.00");
    expect(report.totals.trueProfit).toBe("-620.00");
  });

  it("partial allocated ad spend with full Meta spend: effectiveAdSpend = allocated only", async () => {
    const order = orderRow({
      id: 13,
      fulfillmentStatus: "delivered",
      deliveryCostSnapshot: "400.00",
      deliveryFee: "400.00",
      adSpendAllocatedDzd: "100.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: false }]]],
      [storeOrders, [[order]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 13,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
              packagingCostSnapshot: "20.00",
              procurementDeliveryCostSnapshot: "50.00",
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[{ id: 1 }]]],
      [
        metaAdInsights,
        [[{ adAccountId: 1, externalObjectId: "camp1", spendDzd: "1000.00", impressions: 0, clicks: 0, purchases: 0 }]],
      ],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.adSpend).toBe("100.00");
    expect(report.totals.roas).toBe("30.00");
  });

  it("no Meta spend: effectiveAdSpend falls back to allocated ad spend", async () => {
    const order = orderRow({
      id: 14,
      fulfillmentStatus: "delivered",
      deliveryCostSnapshot: "400.00",
      deliveryFee: "400.00",
      adSpendAllocatedDzd: "200.00",
    });
    const queues = new Map<object, unknown[][]>([
      [profitabilitySettings, [[{ includePendingOrders: false }]]],
      [storeOrders, [[order]]],
      [
        storeOrderItems,
        [
          [
            itemRow({
              orderId: 14,
              lineTotal: "3000.00",
              productCostSnapshot: "500.00",
              packagingCostSnapshot: "20.00",
              procurementDeliveryCostSnapshot: "50.00",
            }),
          ],
        ],
      ],
      [metaAdAccounts, [[]]],
      [metaAdInsights, [[]]],
      [metaCampaigns, [[]]],
      [profitabilityCampaignLinks, [[]]],
    ]);
    mocks.getDb.mockResolvedValue(fakeDb(queues));

    const report = await getProfitabilityReport(7);

    expect(report.totals.adSpend).toBe("200.00");
    expect(report.totals.cpa).toBe("200.00");
    expect(report.totals.roas).toBe("15.00");
  });

  describe("meta daily insights aggregation", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("separate January and February insights sum to 1500", async () => {
      const order = orderRow({
        id: 20,
        fulfillmentStatus: "delivered",
        total: "3000.00",
        adSpendAllocatedDzd: "0.00",
      });
      const queues = new Map<object, unknown[][]>([
        [profitabilitySettings, [[{ includePendingOrders: false }]]],
        [storeOrders, [[order]]],
        [
          storeOrderItems,
          [
            [
              itemRow({
                orderId: 20,
                lineTotal: "3000.00",
                productCostSnapshot: "500.00",
                packagingCostSnapshot: "20.00",
                procurementDeliveryCostSnapshot: "50.00",
              }),
            ],
          ],
        ],
        [metaAdAccounts, [[{ id: 1 }]]],
        [
          metaAdInsights,
          [
            [
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-01",
                dateStop: "2026-01-31",
                spendDzd: "1000.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-02-01",
                dateStop: "2026-02-28",
                spendDzd: "500.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
            ],
          ],
        ],
        [metaCampaigns, [[]]],
        [profitabilityCampaignLinks, [[]]],
      ]);
      mocks.getDb.mockResolvedValue(fakeDb(queues));

      const report = await getProfitabilityReport(7);

      expect(report.totals.adSpend).toBe("1500.00");
    });

    it("same range synced twice does not double (upsert replaces)", async () => {
      const order = orderRow({
        id: 21,
        fulfillmentStatus: "delivered",
        total: "3000.00",
        adSpendAllocatedDzd: "0.00",
      });
      const queues = new Map<object, unknown[][]>([
        [profitabilitySettings, [[{ includePendingOrders: false }]]],
        [storeOrders, [[order]]],
        [
          storeOrderItems,
          [
            [
              itemRow({
                orderId: 21,
                lineTotal: "3000.00",
                productCostSnapshot: "500.00",
                packagingCostSnapshot: "20.00",
                procurementDeliveryCostSnapshot: "50.00",
              }),
            ],
          ],
        ],
        [metaAdAccounts, [[{ id: 1 }]]],
        [
          metaAdInsights,
          [
            [
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-01",
                dateStop: "2026-01-31",
                spendDzd: "1000.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
            ],
          ],
        ],
        [metaCampaigns, [[]]],
        [profitabilityCampaignLinks, [[]]],
      ]);
      mocks.getDb.mockResolvedValue(fakeDb(queues));

      const report = await getProfitabilityReport(7);

      expect(report.totals.adSpend).toBe("1000.00");
    });

    it("old range rows still collected as before", async () => {
      const order = orderRow({
        id: 22,
        fulfillmentStatus: "delivered",
        total: "3000.00",
        adSpendAllocatedDzd: "0.00",
      });
      const queues = new Map<object, unknown[][]>([
        [profitabilitySettings, [[{ includePendingOrders: false }]]],
        [storeOrders, [[order]]],
        [
          storeOrderItems,
          [
            [
              itemRow({
                orderId: 22,
                lineTotal: "3000.00",
                productCostSnapshot: "500.00",
                packagingCostSnapshot: "20.00",
                procurementDeliveryCostSnapshot: "50.00",
              }),
            ],
          ],
        ],
        [metaAdAccounts, [[{ id: 1 }]]],
        [
          metaAdInsights,
          [
            [
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-01",
                dateStop: "2026-01-31",
                spendDzd: "1000.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
            ],
          ],
        ],
        [metaCampaigns, [[]]],
        [profitabilityCampaignLinks, [[]]],
      ]);
      mocks.getDb.mockResolvedValue(fakeDb(queues));

      const report = await getProfitabilityReport(7);

      expect(report.totals.adSpend).toBe("1000.00");
    });

    it("daily-only rows sum correctly", async () => {
      const order = orderRow({
        id: 23,
        fulfillmentStatus: "delivered",
        total: "3000.00",
        adSpendAllocatedDzd: "0.00",
      });
      const queues = new Map<object, unknown[][]>([
        [profitabilitySettings, [[{ includePendingOrders: false }]]],
        [storeOrders, [[order]]],
        [
          storeOrderItems,
          [
            [
              itemRow({
                orderId: 23,
                lineTotal: "3000.00",
                productCostSnapshot: "500.00",
                packagingCostSnapshot: "20.00",
                procurementDeliveryCostSnapshot: "50.00",
              }),
            ],
          ],
        ],
        [metaAdAccounts, [[{ id: 1 }]]],
        [
          metaAdInsights,
          [
            [
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-01",
                dateStop: "2026-01-01",
                spendDzd: "30.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-02",
                dateStop: "2026-01-02",
                spendDzd: "40.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
              {
                adAccountId: 1,
                externalObjectId: "camp1",
                dateStart: "2026-01-03",
                dateStop: "2026-01-03",
                spendDzd: "50.00",
                impressions: 0,
                clicks: 0,
                purchases: 0,
              },
            ],
          ],
        ],
        [metaCampaigns, [[]]],
        [profitabilityCampaignLinks, [[]]],
      ]);
      mocks.getDb.mockResolvedValue(fakeDb(queues));

      const report = await getProfitabilityReport(7);

      expect(report.totals.adSpend).toBe("120.00");
    });
  });
});
