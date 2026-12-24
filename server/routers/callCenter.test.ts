import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  login: vi.fn(),
  dashboard: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  distributionSettings: vi.fn(),
  saveDistributionSettings: vi.fn(),
  getDistributionSettings: vi.fn(),
  updateOrderStatus: vi.fn(),
  notifyCallCenterAgents: vi.fn(),
}));

vi.mock("../callCenterDb", () => ({
  createCallCenterAgent: mocks.create,
  listCallCenterAgents: mocks.list,
  loginCallCenterAgent: mocks.login,
  getCallCenterDashboard: mocks.dashboard,
  deleteCallCenterAgent: mocks.remove,
  updateCallCenterAgent: mocks.update,
  getCallCenterDistributionSettings: mocks.getDistributionSettings,
  saveCallCenterDistributionSettings: mocks.saveDistributionSettings,
  updateCallCenterOrderStatus: mocks.updateOrderStatus,
}));

vi.mock("../callCenterNotifications", () => ({
  notifyCallCenterAgents: mocks.notifyCallCenterAgents,
  statusChangeEventFor: (status: string) =>
    status === "cancelled"
      ? "cancelled"
      : ["customer_unresponsive", "phone_cancelled", "fake"].includes(status)
        ? "unresponsive"
        : "status_change",
}));

import { appRouter } from "../routers";
import type { TrpcContext } from "../_core/context";

function context(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "owner",
      name: "مالك",
      email: "owner@example.com",
      role: "admin",
    },
    store: {
      id: 7,
      ownerId: 42,
      name: "متجر",
      slug: "store",
      language: "dz-ar",
      templateId: null,
      aiStyleConfig: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    storeId: 7,
    req: {} as never,
    res: {} as never,
  };
}

describe("Call Center router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates an owner-scoped agent with selected products", async () => {
    mocks.create.mockResolvedValue({
      id: 8,
      name: "فريق التأكيد",
      email: "agent@gmail.com",
      enabled: true,
      productIds: [3, 4],
    });
    const result = await appRouter
      .createCaller(context())
      .callCenter.create({
        name: "فريق التأكيد",
        email: "agent@gmail.com",
        password: "safe-pass-123",
        productIds: [3, 4],
      });
    expect(mocks.create).toHaveBeenCalledWith(42, 7, {
      name: "فريق التأكيد",
      email: "agent@gmail.com",
      password: "safe-pass-123",
      notifyNewOrders: true,
      notifyStatusChanges: true,
      notifyCancelledOrders: true,
      notifyUnresponsiveOrders: true,
      notifyFollowUp: true,
      compensationMode: "all_orders",
      generalOrderRate: "0.00",
      completedOrderRate: "0.00",
      productIds: [3, 4],
    });
    expect(result.productIds).toEqual([3, 4]);
  });

  it("returns an opaque login token and an isolated dashboard contract", async () => {
    mocks.login.mockResolvedValue({
      token: "a".repeat(64),
      agent: {
        id: 8,
        ownerId: 42,
        name: "فريق التأكيد",
        email: "agent@example.com",
      },
    });
    mocks.dashboard.mockResolvedValue({
      agent: { id: 8, name: "فريق التأكيد", email: "agent@example.com" },
      products: [{ id: 3, title: "منتج" }],
      stats: { total: 1, new: 1, confirmed: 0, shipped: 0, cancelled: 0 },
      orders: [],
    });
    const caller = appRouter.createCaller(context());
    const login = await caller.callCenter.login({
      email: "agent@example.com",
      password: "safe-pass-123",
    });
    const dashboard = await caller.callCenter.dashboard({ token: login.token });
    expect(login.token).toHaveLength(64);
    expect(dashboard.stats.total).toBe(1);
    expect(mocks.dashboard).toHaveBeenCalledWith(login.token);
  });

  it("saves the store-level distribution settings under the tenant", async () => {
    mocks.saveDistributionSettings.mockResolvedValue({
      autoDistribute: false,
      distributionScope: "specific",
      productIds: [3],
    });
    const result = await appRouter
      .createCaller(context())
      .callCenter.saveDistributionSettings({
        autoDistribute: false,
        distributionScope: "specific",
        productIds: [3],
      });
    expect(mocks.saveDistributionSettings).toHaveBeenCalledWith(42, 7, {
      autoDistribute: false,
      distributionScope: "specific",
      productIds: [3],
    });
    expect(result.autoDistribute).toBe(false);
  });

  it("scopes distribution settings to the caller's tenant and ignores storeId in the input", async () => {
    mocks.getDistributionSettings.mockResolvedValue({
      autoDistribute: true,
      distributionScope: "all",
      productIds: [],
    });
    mocks.saveDistributionSettings.mockResolvedValue({
      autoDistribute: true,
      distributionScope: "all",
      productIds: [],
    });
    // A different tenant context must never read/write another store's row, and
    // an extra storeId in the payload must be ignored (tenant = session only).
    const base = context();
    const otherTenant = {
      ...base,
      storeId: 9,
      store: { ...base.store!, id: 9 },
    };
    const payload = {
      autoDistribute: true,
      distributionScope: "all" as const,
      productIds: [] as number[],
      storeId: 999,
    };
    await appRouter
      .createCaller(otherTenant)
      .callCenter.saveDistributionSettings(payload);
    expect(mocks.saveDistributionSettings).toHaveBeenCalledWith(42, 9, {
      autoDistribute: true,
      distributionScope: "all",
      productIds: [],
    });
    await appRouter.createCaller(otherTenant).callCenter.distributionSettings();
    expect(mocks.getDistributionSettings).toHaveBeenCalledWith(9);
  });

  it("returns how many orders went back to the queue when an agent is disabled", async () => {
    mocks.update.mockResolvedValue({
      id: 8,
      name: "فريق التأكيد",
      email: "agent@gmail.com",
      enabled: false,
      productIds: [3],
      releasedOrderCount: 4,
    });
    const result = await appRouter.createCaller(context()).callCenter.update({
      agentId: 8,
      name: "فريق التأكيد",
      email: "agent@gmail.com",
      enabled: false,
      productIds: [3],
    });
    expect(result.releasedOrderCount).toBe(4);
  });

  const statusInput = {
    token: "a".repeat(64),
    orderId: 12,
    fulfillmentStatus: "confirmed" as const,
    expectedStatus: "new" as const,
    expectedUpdatedAt: "2026-12-24T10:00:00.000Z",
    actionId: "action-0001",
    ageMs: 1_500,
  };
  const updatedOrder = {
    id: 12,
    storeId: 7,
    orderNumber: "ABD-000012",
    customerName: "محمد أمين",
    customerPhone: "0550000000",
    total: "8400.00",
    wilaya: "الجزائر",
    deliveryMethod: "home",
    fulfillmentStatus: "confirmed",
  };

  it("applies the guarded status update and notifies the assigned agent once", async () => {
    mocks.updateOrderStatus.mockResolvedValue({
      outcome: "applied",
      order: updatedOrder,
    });
    const caller = appRouter.createCaller(context());
    const result = await caller.callCenter.updateOrderStatus(statusInput);
    expect(mocks.updateOrderStatus).toHaveBeenCalledWith({
      token: statusInput.token,
      orderId: 12,
      fulfillmentStatus: "confirmed",
      expectedStatus: "new",
      expectedUpdatedAt: new Date("2026-12-24T10:00:00.000Z"),
    });
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledTimes(1);
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledWith(
      7,
      12,
      "status_change",
      expect.objectContaining({ fulfillmentStatus: "confirmed" })
    );
    expect(result).toMatchObject({ id: 12, fulfillmentStatus: "confirmed" });
  });

  it("does not notify on a no-op replay", async () => {
    mocks.updateOrderStatus.mockResolvedValue({
      outcome: "noop",
      order: updatedOrder,
    });
    const caller = appRouter.createCaller(context());
    const result = await caller.callCenter.updateOrderStatus(statusInput);
    expect(result).toMatchObject({ id: 12, fulfillmentStatus: "confirmed" });
    expect(mocks.notifyCallCenterAgents).not.toHaveBeenCalled();
  });

  it("returns 409 CONFLICT (and no notification) when the order changed", async () => {
    mocks.updateOrderStatus.mockResolvedValue({
      outcome: "conflict",
      currentStatus: "cancelled",
    });
    const caller = appRouter.createCaller(context());
    await expect(
      caller.callCenter.updateOrderStatus(statusInput)
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.notifyCallCenterAgents).not.toHaveBeenCalled();
  });

  it("rejects an action older than 15 minutes before touching the database", async () => {
    const caller = appRouter.createCaller(context());
    await expect(
      caller.callCenter.updateOrderStatus({
        ...statusInput,
        ageMs: 15 * 60 * 1000 + 1,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.updateOrderStatus).not.toHaveBeenCalled();
  });

  it("two concurrent identical actions produce one effect and one email", async () => {
    mocks.updateOrderStatus
      .mockResolvedValueOnce({ outcome: "applied", order: updatedOrder })
      .mockResolvedValueOnce({ outcome: "noop", order: updatedOrder });
    const caller = appRouter.createCaller(context());
    const results = await Promise.all([
      caller.callCenter.updateOrderStatus(statusInput),
      caller.callCenter.updateOrderStatus(statusInput),
    ]);
    expect(results).toHaveLength(2);
    expect(mocks.updateOrderStatus).toHaveBeenCalledTimes(2);
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledTimes(1);
  });
});
