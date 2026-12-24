import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  createCodOrder: vi.fn(),
  getPublicStoreProduct: vi.fn(),
  listStoreOrders: vi.fn(),
  updateOrderStatus: vi.fn(),
  assignNewOrderToCallCenterAgent: vi.fn(),
  notifyNewOrder: vi.fn(),
  notifyCallCenterAgents: vi.fn(),
  getConnecteurSecret: vi.fn(),
  evaluateOrderClean: vi.fn(),
}));

vi.mock("../db", () => ({
  createCodOrder: mocks.createCodOrder,
  getPublicStoreProduct: mocks.getPublicStoreProduct,
  listStoreOrders: mocks.listStoreOrders,
  updateStoreOrderStatus: mocks.updateOrderStatus,
  getConnecteurSecret: mocks.getConnecteurSecret,
  evaluateOrderClean: mocks.evaluateOrderClean,
}));

vi.mock("../callCenterDb", () => ({
  assignNewOrderToCallCenterAgent: mocks.assignNewOrderToCallCenterAgent,
}));

vi.mock("../notifications", () => ({
  notifyNewOrder: mocks.notifyNewOrder,
}));

vi.mock("../callCenterNotifications", () => ({
  notifyCallCenterAgents: mocks.notifyCallCenterAgents,
}));

import { appRouter } from "../routers";

function context(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "store-owner",
      email: "owner@example.com",
      name: "Store Owner",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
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
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("orders.createCod", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createCodOrder.mockResolvedValue({
      id: 12,
      orderNumber: "ABD-000012",
      total: "8400.00",
      paymentMethod: "cod",
    });
    mocks.getConnecteurSecret.mockResolvedValue(null);
    mocks.evaluateOrderClean.mockResolvedValue(undefined);
    mocks.listStoreOrders.mockResolvedValue([
      { id: 12, orderNumber: "ABD-000012" },
    ]);
    mocks.updateOrderStatus.mockResolvedValue({
      id: 12,
      fulfillmentStatus: "shipped",
    });
  });

  it("creates a cash-on-delivery order from validated and merged cart lines", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.orders.createCod({
      customerName: "محمد أمين",
      customerPhone: "0550000000",
      wilaya: "الجزائر",
      wilayaCode: "05",
      address: "الحي الجديد، شارع 1",
      notes: "اتصل قبل التوصيل",
      lines: [
        { productId: 7, variantId: 11, quantity: 1 },
        { productId: 7, variantId: 11, quantity: 2 },
      ],
    });

    expect(mocks.createCodOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: "محمد أمين",
        wilaya: "الجزائر",
        wilayaCode: "05",
      }),
      [{ productId: 7, variantId: 11, quantity: 3 }],
      []
    );
    expect(result).toMatchObject({
      orderNumber: "ABD-000012",
      paymentMethod: "cod",
    });
  });

  it("normalises a formatted Algerian phone before creating the order", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orders.createCod({
      customerName: "محمد أمين",
      customerPhone: "+213 555 123 456",
      wilaya: "الجزائر",
      address: "الحي الجديد، شارع 1",
      lines: [{ productId: 7, quantity: 1 }],
    });

    expect(mocks.createCodOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customerPhone: "0555123456" }),
      expect.anything(),
      []
    );
  });

  it("rejects a phone number that is not a 10-digit Algerian mobile number", async () => {
    const caller = appRouter.createCaller(context());
    await expect(
      caller.orders.createCod({
        customerName: "محمد أمين",
        customerPhone: "021234567",
        wilaya: "الجزائر",
        address: "الحي الجديد، شارع 1",
        lines: [{ productId: 7, quantity: 1 }],
      })
    ).rejects.toThrow("رقم الهاتف يجب أن يبدأ");
    expect(mocks.createCodOrder).not.toHaveBeenCalled();
  });

  it.each([0, -1, 51, 1.5])(
    "rejects an out-of-range line quantity (%s) before creating an order",
    async quantity => {
      const caller = appRouter.createCaller(context());
      await expect(
        caller.orders.createCod({
          customerName: "محمد أمين",
          customerPhone: "0550000000",
          wilaya: "الجزائر",
          address: "الحي الجديد، شارع 1",
          lines: [{ productId: 7, quantity }],
        })
      ).rejects.toThrow();
      expect(mocks.createCodOrder).not.toHaveBeenCalled();
    }
  );

  it("accepts an upsell-flagged line and forwards it (value not trusted here)", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orders.createCod({
      customerName: "محمد أمين",
      customerPhone: "0550000000",
      wilaya: "الجزائر",
      address: "الحي الجديد، شارع 1",
      lines: [
        { productId: 7, quantity: 1 },
        { productId: 9, quantity: 1, priceOverride: "0.01" },
      ],
    });

    expect(mocks.createCodOrder).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining([
        expect.objectContaining({ productId: 9, priceOverride: "0.01" }),
      ]),
      []
    );
  });

  it("returns orders only for the authenticated store owner", async () => {
    const caller = appRouter.createCaller(context());
    const orders = await caller.orders.list();

    expect(mocks.listStoreOrders).toHaveBeenCalledWith(7);
    expect(orders).toEqual([{ id: 12, orderNumber: "ABD-000012" }]);
  });

  it("returns a deduplicated double submit without re-running side effects", async () => {
    mocks.createCodOrder.mockResolvedValueOnce({
      id: 12,
      orderNumber: "ABD-000012",
      total: "8400.00",
      paymentMethod: "cod",
      sharkCodDiscountPercent: 0,
      retargetDiscountPercent: 0,
      deduplicated: true,
    });
    const caller = appRouter.createCaller(context());
    const result = await caller.orders.createCod({
      customerName: "محمد أمين",
      customerPhone: "0550000000",
      wilaya: "الجزائر",
      address: "الحي الجديد، شارع 1",
      lines: [{ productId: 7, quantity: 1 }],
    });
    expect(result).toMatchObject({ id: 12, deduplicated: true });
    expect(mocks.updateOrderStatus).not.toHaveBeenCalled();
    expect(mocks.assignNewOrderToCallCenterAgent).not.toHaveBeenCalled();
  });

  it("updates a fulfillment status only through the authenticated store owner", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.orders.updateStatus({
      orderId: 12,
      fulfillmentStatus: "shipped",
    });

    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(7, 12, "shipped", {
      strictInventory: false,
    });
    expect(result).toMatchObject({ id: 12, fulfillmentStatus: "shipped" });
  });

  it("keeps a human confirmation strict on stock", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orders.updateStatus({
      orderId: 12,
      fulfillmentStatus: "confirmed",
    });
    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(7, 12, "confirmed", {
      strictInventory: true,
    });
  });

  it("scopes call center notifications to the order id for new orders", async () => {
    mocks.getPublicStoreProduct.mockResolvedValueOnce({
      id: 7,
      storeId: 7,
      ownerId: 42,
    });
    const caller = appRouter.createCaller(context());
    await caller.orders.createCod({
      customerName: "محمد أمين",
      customerPhone: "0550000000",
      wilaya: "الجزائر",
      address: "الحي الجديد، شارع 1",
      lines: [{ productId: 7, quantity: 1 }],
    });
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledWith(
      7,
      12,
      "new_order",
      expect.objectContaining({ orderNumber: "ABD-000012" })
    );
  });

  it("scopes status-change notifications to the order id", async () => {
    mocks.listStoreOrders.mockResolvedValueOnce([
      {
        id: 12,
        orderNumber: "ABD-000012",
        customerName: "محمد أمين",
        customerPhone: "0550000000",
        total: "8400.00",
        wilaya: "الجزائر",
        deliveryMethod: "home",
        items: [{ productId: 7 }],
      },
    ]);
    const caller = appRouter.createCaller(context());
    await caller.orders.updateStatus({
      orderId: 12,
      fulfillmentStatus: "shipped",
    });
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledWith(
      7,
      12,
      "status_change",
      expect.objectContaining({ fulfillmentStatus: "shipped" })
    );
    expect(mocks.notifyCallCenterAgents).toHaveBeenCalledWith(
      7,
      12,
      "follow_up",
      expect.objectContaining({ fulfillmentStatus: "shipped" })
    );
  });
});
