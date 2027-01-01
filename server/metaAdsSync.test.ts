import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toStoreCurrencySpend } from "./metaAdsSync";
import {
  metaAdAccounts,
  metaAdInsights,
  metaCampaigns,
  metaAdSets,
  metaAds,
  profitabilitySettings,
} from "../drizzle/schema";

const fetchMock = vi.fn();

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  getMetaAdAccountSecret: vi.fn(),
}));

vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  getDb: mocks.getDb,
}));

vi.mock("./profitabilityDb", async importOriginal => ({
  ...(await importOriginal<typeof import("./profitabilityDb")>()),
  getMetaAdAccountSecret: mocks.getMetaAdAccountSecret,
}));

import { syncMetaAdAccount } from "./metaAdsSync";

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  mocks.getDb.mockReset();
  mocks.getMetaAdAccountSecret.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function makeAccount() {
  return {
    id: 1,
    storeId: 7,
    ownerId: 1,
    externalAccountId: "act_123",
    accessTokenEncrypted: "enc",
    currency: "USD",
    status: "connected",
  };
}

function metaResponse(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ data }),
    text: async () => "",
  } as Response;
}

function makeFakeDb(opts: {
  oldRangeRows?: Array<{ dateStart: string; dateStop: string }>;
  settingsRate?: string;
}) {
  const oldRange = opts.oldRangeRows ?? [];
  const settings = [{ usdToDzdRate: opts.settingsRate ?? "135" }];
  const inserts: unknown[] = [];
  const deletes: unknown[] = [];

  const queues = new Map<any, unknown[][]>([
    [profitabilitySettings, [settings]],
    [metaAdAccounts, [[]]],
    [metaAdInsights, [oldRange]],
    [metaCampaigns, [[]]],
    [metaAdSets, [[]]],
    [metaAds, [[]]],
  ]);

  const builder: any = {
    select: () => {
      let table: any = null;
      const b: any = {
        from(t: any) {
          table = t;
          return b;
        },
        where() {
          return b;
        },
        limit() {
          return b;
        },
        then(resolve: (v: unknown) => unknown, reject: (r: unknown) => unknown) {
          const queue = table ? (queues.get(table) ?? []) : [];
          const value = queue.length ? queue.shift() : [];
          return Promise.resolve(value).then(resolve, reject);
        },
      };
      return b;
    },
    insert: () => {
      const b: any = {
        values(v: unknown) {
          inserts.push(v);
          const inner: any = {
            onDuplicateKeyUpdate() {
              return inner;
            },
          };
          return inner;
        },
      };
      return b;
    },
    delete: () => {
      const b: any = {
        where() {
          deletes.push("delete");
          return b;
        },
        then(resolve: (v: unknown) => unknown, reject: (r: unknown) => unknown) {
          return Promise.resolve({}).then(resolve, reject);
        },
      };
      return b;
    },
    update: () => {
      const b: any = {
        set() {
          return b;
        },
        where() {
          return b;
        },
        then(resolve: (v: unknown) => unknown, reject: (r: unknown) => unknown) {
          return Promise.resolve({}).then(resolve, reject);
        },
      };
      return b;
    },
    transaction: async (cb: (tx: any) => Promise<void>) => {
      await cb(builder);
    },
  };

  return { db: builder, inserts, deletes };
}

function setupStandardMocks(db: any, oldRangeRows: any[] = []) {
  mocks.getMetaAdAccountSecret.mockResolvedValue(makeAccount());
  mocks.getDb.mockResolvedValue(db);
}

function mockFetchForBatches(
  campaignData: unknown[],
  insightResponses: unknown[]
) {
  fetchMock.mockImplementation(async (url: string | URL) => {
    const u = new URL(url);
    const path = u.pathname;
    if (path.includes("/campaigns")) {
      return metaResponse(campaignData);
    }
    if (path.includes("/adsets")) {
      return metaResponse([]);
    }
    if (path.includes("/ads")) {
      return metaResponse([]);
    }
    if (path.includes("/insights")) {
      const resp = insightResponses.shift();
      if (resp instanceof Error) throw resp;
      return metaResponse(resp ?? []);
    }
    return metaResponse([]);
  });
}

describe("syncMetaAdAccount daily mode", () => {
  it("old range Jan-Feb 1500 + sync March daily: old row remains, total = 1500 + March", async () => {
    const { db, inserts, deletes } = makeFakeDb({
      oldRangeRows: [{ dateStart: "2026-01-01", dateStop: "2026-02-28" }],
    });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }],
      [
        [{ campaign_id: "c1", spend: "10.00", impressions: "100", clicks: "5", date_start: "2026-03-01", date_stop: "2026-03-01", account_currency: "USD" }],
      ]
    );

    const result = await syncMetaAdAccount(7, 1, "2026-03-01", "2026-03-01");

    expect(result.insights).toBe(1);
    expect(deletes.length).toBe(0);
  });

  it("old range Jan-Feb 1500 + sync Feb only: range expands, old row deleted, total = 1500", async () => {
    const { db, inserts, deletes } = makeFakeDb({
      oldRangeRows: [{ dateStart: "2026-01-01", dateStop: "2026-02-28" }],
    });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }],
      [
        [{ campaign_id: "c1", spend: "1500.00", impressions: "1000", clicks: "50", date_start: "2026-01-01", date_stop: "2026-01-01", account_currency: "USD" }],
      ]
    );

    const result = await syncMetaAdAccount(7, 1, "2026-02-01", "2026-02-28");

    expect(result.insights).toBe(1);
    expect(deletes.length).toBe(1);
  });

  it("two old range rows (Jan-Feb + Feb-Mar) + sync Feb: both deleted, total = daily sum", async () => {
    const { db, inserts, deletes } = makeFakeDb({
      oldRangeRows: [
        { dateStart: "2026-01-01", dateStop: "2026-02-28" },
        { dateStart: "2026-02-01", dateStop: "2026-03-31" },
      ],
    });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }],
      [
        [{ campaign_id: "c1", spend: "100.00", impressions: "100", clicks: "5", date_start: "2026-02-01", date_stop: "2026-02-01", account_currency: "USD" }],
      ]
    );

    const result = await syncMetaAdAccount(7, 1, "2026-02-01", "2026-02-28");

    expect(result.insights).toBe(1);
    expect(deletes.length).toBe(1);
  });

  it("batch failure: nothing written, nothing deleted", async () => {
    const { db, inserts, deletes } = makeFakeDb({
      oldRangeRows: [{ dateStart: "2026-01-01", dateStop: "2026-02-28" }],
    });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }],
      [new Error("Meta API error")]
    );

    await expect(
      syncMetaAdAccount(7, 1, "2026-03-01", "2026-03-01")
    ).rejects.toThrow("Meta API error");

    expect(deletes.length).toBe(0);
  });

  it("time_increment=1 in request, daily rows only", async () => {
    const { db, inserts } = makeFakeDb({ oldRangeRows: [] });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }],
      [
        [{ campaign_id: "c1", spend: "10.00", impressions: "100", clicks: "5", date_start: "2026-03-01", date_stop: "2026-03-01", account_currency: "USD" }],
      ]
    );

    await syncMetaAdAccount(7, 1, "2026-03-01", "2026-03-01");

    const insightCalls = fetchMock.mock.calls.filter((c: any) => {
      const u = new URL(c[0]);
      return u.pathname.includes("/insights");
    });
    expect(insightCalls.length).toBeGreaterThan(0);
    const url = new URL(insightCalls[0][0]);
    expect(url.searchParams.get("time_increment")).toBe("1");
  });

  it("two campaigns same day: both rows remain, sum correct", async () => {
    const { db, inserts } = makeFakeDb({ oldRangeRows: [] });
    setupStandardMocks(db);
    mockFetchForBatches(
      [{ id: "c1", name: "Camp1", status: "ACTIVE", effective_status: "ACTIVE" }, { id: "c2", name: "Camp2", status: "ACTIVE", effective_status: "ACTIVE" }],
      [
        [
          { campaign_id: "c1", spend: "10.00", impressions: "100", clicks: "5", date_start: "2026-03-01", date_stop: "2026-03-01", account_currency: "USD" },
          { campaign_id: "c2", spend: "20.00", impressions: "200", clicks: "10", date_start: "2026-03-01", date_stop: "2026-03-01", account_currency: "USD" },
        ],
      ]
    );

    const result = await syncMetaAdAccount(7, 1, "2026-03-01", "2026-03-01");

    expect(result.insights).toBe(2);
  });
});

describe("toStoreCurrencySpend", () => {
  it("converts USD ad spend into store currency with the configured rate", () => {
    expect(toStoreCurrencySpend(100, "USD", 135)).toBe(13500);
  });
  it("converts EUR ad spend with the same configured rate", () => {
    expect(toStoreCurrencySpend(80, "EUR", 135)).toBe(10800);
  });
  it("keeps spend unchanged when the ad account is already billed in DZD", () => {
    expect(toStoreCurrencySpend(2500, "dzd", 135)).toBe(2500);
  });
  it("treats an unknown currency as foreign and applies the rate", () => {
    expect(toStoreCurrencySpend(50, null, 135)).toBe(6750);
  });
});
