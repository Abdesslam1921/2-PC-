/* @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CALL_CENTER_ACTION_TTL_MS,
  createOutboxEntry,
  loadOutbox,
  outboxStorageKey,
  retryDelayMs,
  saveOutbox,
  sendOutboxEntry,
  type CallCenterOutboxEntry,
} from "./callCenterOutbox";

const token = "t".repeat(40);
const baseEntry = (overrides: Partial<CallCenterOutboxEntry> = {}) => {
  const now = Date.now();
  return {
    actionId: "action-unit-1",
    orderId: 9,
    expectedStatus: "new",
    expectedUpdatedAt: "2026-12-24T10:00:00.000Z",
    targetStatus: "confirmed",
    createdAt: now,
    expiresAt: now + CALL_CENTER_ACTION_TTL_MS,
    attempts: 0,
    nextAttemptAt: now,
    ...overrides,
  };
};

describe("Call Center outbox storage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("creates entries without customer data and isolates them per employee", () => {
    const entry = createOutboxEntry(
      {
        id: 9,
        fulfillmentStatus: "new",
        updatedAt: "2026-12-24T10:00:00.000Z",
      },
      "confirmed"
    );
    expect(entry).toMatchObject({
      orderId: 9,
      expectedStatus: "new",
      targetStatus: "confirmed",
      expectedUpdatedAt: "2026-12-24T10:00:00.000Z",
    });
    saveOutbox(5, [entry]);
    expect(loadOutbox(5)).toEqual([entry]);
    expect(loadOutbox(6)).toEqual([]);
    expect(localStorage.getItem(outboxStorageKey(5))).not.toContain(token);
  });

  it("strips unexpected fields when reading persisted entries", () => {
    localStorage.setItem(
      outboxStorageKey(5),
      JSON.stringify([
        {
          ...baseEntry(),
          customerName: "سارة",
          customerPhone: "0661998877",
          token,
        },
      ])
    );
    const loaded = loadOutbox(5);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).not.toHaveProperty("customerName");
    expect(loaded[0]).not.toHaveProperty("customerPhone");
    expect(loaded[0]).not.toHaveProperty("token");
  });
});

describe("Call Center outbox sending", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not send an expired action", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const expired = baseEntry({
      createdAt: Date.now() - CALL_CENTER_ACTION_TTL_MS - 1000,
      expiresAt: Date.now() - 1000,
    });
    await expect(sendOutboxEntry(token, expired)).resolves.toEqual({
      kind: "expired",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends expected state, actionId and ageMs", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const entry = baseEntry({ createdAt: Date.now() - 2500 });
    await expect(sendOutboxEntry(token, entry)).resolves.toEqual({
      kind: "success",
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as {
      json: Record<string, unknown>;
    };
    expect(body.json).toMatchObject({
      token,
      orderId: 9,
      fulfillmentStatus: "confirmed",
      expectedStatus: "new",
      expectedUpdatedAt: "2026-12-24T10:00:00.000Z",
      actionId: "action-unit-1",
    });
    expect(Number(body.json.ageMs)).toBeGreaterThanOrEqual(2500);
  });

  it.each([
    [409, "conflict"],
    [401, "session"],
    [400, "terminal"],
    [403, "terminal"],
    [404, "terminal"],
    [408, "transient"],
    [429, "transient"],
    [500, "transient"],
    [503, "transient"],
  ])("classifies HTTP %s as %s", async (status, kind) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error: { message: "x" } }),
      })
    );
    await expect(sendOutboxEntry(token, baseEntry())).resolves.toMatchObject({
      kind,
    });
  });

  it("treats network errors as transient and uses capped backoff", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(sendOutboxEntry(token, baseEntry())).resolves.toMatchObject({
      kind: "transient",
    });
    expect([0, 1, 2, 3, 4, 5, 12].map(retryDelayMs)).toEqual([
      2000, 4000, 8000, 16000, 30000, 60000, 60000,
    ]);
  });
});
