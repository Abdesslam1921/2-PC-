import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  getGoogleOAuthConnection: vi.fn(),
}));

vi.mock("./db", () => ({
  getDb: mocks.getDb,
  getGoogleOAuthConnection: mocks.getGoogleOAuthConnection,
}));

import {
  buildCallCenterEmail,
  isAgentSubscribedToEvent,
  notifyCallCenterAgents,
  statusChangeEventFor,
} from "./callCenterNotifications";

const flags = {
  notifyNewOrders: true,
  notifyStatusChanges: true,
  notifyCancelledOrders: true,
  notifyUnresponsiveOrders: true,
  notifyFollowUp: true,
};

const order = {
  orderNumber: "ABD-000123",
  customerName: "محمد أمين",
  customerPhone: "0550000000",
  total: "8400.00",
  wilaya: "الجزائر",
  deliveryMethod: "home",
  fulfillmentStatus: "new",
};

function fakeDb(results: unknown[][]) {
  const select = () => {
    const builder = {
      from: () => builder,
      innerJoin: () => builder,
      where: () => builder,
      limit: () => Promise.resolve(results.shift() ?? []),
      then: (
        resolve: (value: unknown) => unknown,
        reject: (reason: unknown) => unknown
      ) => Promise.resolve(results.shift() ?? []).then(resolve, reject),
    };
    return builder;
  };
  return { select };
}

describe("Call Center Gmail notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("oauth2.googleapis.com/token"))
          return new Response(JSON.stringify({ access_token: "access" }), {
            status: 200,
          });
        if (url.includes("gmail.googleapis.com"))
          return new Response("{}", { status: 200 });
        return new Response("{}", { status: 404 });
      })
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("formats a new-order message with the order identity and delivery details", () => {
    const email = buildCallCenterEmail("new_order", {
      orderNumber: "ABD-000123",
      customerName: "محمد أمين",
      customerPhone: "0550000000",
      total: "8400.00",
      wilaya: "الجزائر",
      deliveryMethod: "home",
      fulfillmentStatus: "new",
    });

    expect(email.subject).toContain("ABD-000123");
    expect(email.body).toContain("محمد أمين");
    expect(email.body).toContain("الجزائر");
    expect(email.body).toContain("التوصيل: منزل");
    expect(email.body).toContain("الحالة: جديد");
  });

  it("labels status-change notifications in Arabic", () => {
    const email = buildCallCenterEmail("status_change", {
      orderNumber: "ABD-000124",
      customerName: "سارة",
      customerPhone: "0660000000",
      total: "2500.00",
      wilaya: "وهران",
      fulfillmentStatus: "confirmed",
    });

    expect(email.subject).toContain("تحديث حالة طلب");
    expect(email.body).toContain("الحالة: مؤكد");
  });

  it("maps statuses to the matching notification event", () => {
    expect(statusChangeEventFor("cancelled")).toBe("cancelled");
    expect(statusChangeEventFor("customer_unresponsive")).toBe("unresponsive");
    expect(statusChangeEventFor("phone_cancelled")).toBe("unresponsive");
    expect(statusChangeEventFor("fake")).toBe("unresponsive");
    expect(statusChangeEventFor("confirmed")).toBe("status_change");
  });

  it("respects each agent's notification flags", () => {
    expect(isAgentSubscribedToEvent(flags, "new_order")).toBe(true);
    expect(
      isAgentSubscribedToEvent({ ...flags, notifyNewOrders: false }, "new_order")
    ).toBe(false);
    expect(
      isAgentSubscribedToEvent(
        { ...flags, notifyCancelledOrders: false },
        "cancelled"
      )
    ).toBe(false);
  });

  it("sends only to the assigned agent", async () => {
    const dbCalls = fakeDb([
      [{ agentId: 8 }],
      [
        {
          id: 8,
          email: "assigned@gmail.com",
          enabled: true,
          ...flags,
        },
      ],
    ]);
    mocks.getDb.mockResolvedValue(dbCalls);
    mocks.getGoogleOAuthConnection.mockResolvedValue({
      refreshToken: "refresh",
      email: "owner@gmail.com",
    });

    const result = await notifyCallCenterAgents(7, 12, "new_order", order);
    expect(result).toEqual({ sent: 1, skipped: 0 });
    const fetchMock = vi.mocked(fetch);
    const sendCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("gmail.googleapis.com")
    );
    expect(sendCall).toBeTruthy();
    const sentBody = JSON.parse(String(sendCall![1]?.body)) as { raw: string };
    const raw = Buffer.from(sentBody.raw, "base64url").toString("utf8");
    expect(raw).toContain("To: assigned@gmail.com");
    expect(raw).not.toContain("other@gmail.com");
  });

  it("does not notify anyone for an unassigned order", async () => {
    mocks.getDb.mockResolvedValue(fakeDb([[{ agentId: null }]]));
    const result = await notifyCallCenterAgents(7, 12, "new_order", order);
    expect(result).toEqual({ sent: 0, skipped: 0 });
    expect(mocks.getGoogleOAuthConnection).not.toHaveBeenCalled();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("does not notify an assigned agent who disabled that event", async () => {
    mocks.getDb.mockResolvedValue(
      fakeDb([
        [{ agentId: 8 }],
        [
          {
            id: 8,
            email: "assigned@gmail.com",
            enabled: true,
            ...flags,
            notifyNewOrders: false,
          },
        ],
      ])
    );
    const result = await notifyCallCenterAgents(7, 12, "new_order", order);
    expect(result).toEqual({ sent: 0, skipped: 0 });
    expect(mocks.getGoogleOAuthConnection).not.toHaveBeenCalled();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
});
