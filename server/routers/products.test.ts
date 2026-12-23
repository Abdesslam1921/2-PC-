import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  createStoreProduct: vi.fn(),
  listStoreProducts: vi.fn(),
  listPublicStoreProducts: vi.fn(),
  getStoreProductById: vi.fn(),
  getPublicStoreProduct: vi.fn(),
  updateStoreProduct: vi.fn(),
  duplicateStoreProduct: vi.fn(),
  deleteStoreProduct: vi.fn(),
  patchStoreProductCodTrust: vi.fn(),
  storagePut: vi.fn(),
  storagePutExact: vi.fn(),
}));

vi.mock("../db", () => ({
  createStoreProduct: mocks.createStoreProduct,
  listStoreProducts: mocks.listStoreProducts,
  listPublicStoreProducts: mocks.listPublicStoreProducts,
  getStoreProductById: mocks.getStoreProductById,
  getPublicStoreProduct: mocks.getPublicStoreProduct,
  updateStoreProduct: mocks.updateStoreProduct,
  duplicateStoreProduct: mocks.duplicateStoreProduct,
  deleteStoreProduct: mocks.deleteStoreProduct,
  patchStoreProductCodTrust: mocks.patchStoreProductCodTrust,
}));
vi.mock("../storage", () => ({
  storagePut: mocks.storagePut,
  storagePutExact: mocks.storagePutExact,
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

function validProductInput() {
  return {
    title: "تيشيرت قطني",
    description: "قطن ناعم",
    status: "active" as const,
    price: "3200",
    compareAtPrice: "4000",
    costPerItem: "1800",
    sku: "TS-001",
    inventory: 12,
    lowStockThreshold: 3,
    showStockThreshold: 3,
    trackInventory: true,
    continueSelling: false,
    media: [
      {
        id: "media-1",
        fileName: "cotton.jpg",
        dataUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWM4oaGBFTEMLQkAgl1GAXRgBQ4AAAAASUVORK5CYII=",
      },
    ],
    variants: [
      {
        color: "أسود",
        size: "M",
        sku: "TS-BLK-M",
        price: "3200",
        compareAtPrice: "4000",
        stock: 4,
        lowStockThreshold: 2,
        showStockThreshold: 2,
        mediaId: "media-1",
        available: true,
      },
    ],
  };
}

describe("products.create", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storagePutExact.mockImplementation(
      async (key: string, _data: Buffer, _contentType: string) => ({
        key,
        url: `/manus-storage/${key}`,
      })
    );
    mocks.createStoreProduct.mockResolvedValue({
      id: 7,
      title: "تيشيرت قطني",
      images: [],
      variants: [],
    });
    mocks.updateStoreProduct.mockResolvedValue({
      id: 7,
      title: "تيشيرت محدّث",
    });
    mocks.duplicateStoreProduct.mockResolvedValue({
      id: 8,
      title: "تيشيرت قطني — نسخة",
    });
    mocks.deleteStoreProduct.mockResolvedValue({ success: true });
    mocks.getPublicStoreProduct.mockResolvedValue({
      id: 7,
      title: "تيشيرت قطني",
      status: "active",
    });
    mocks.listPublicStoreProducts.mockResolvedValue([
      { id: 7, title: "تيشيرت قطني", status: "active" },
    ]);
  });

  it("stores local product data and uploads attached images without using an external catalog", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.products.create(validProductInput());

    expect(mocks.storagePut).not.toHaveBeenCalled();
    expect(mocks.storagePutExact).toHaveBeenCalled();
    const storedKeys = mocks.storagePutExact.mock.calls.map(call => call[0]);
    expect(storedKeys.some((key: string) => key.endsWith("-w8.webp"))).toBe(true);
    expect(storedKeys.some((key: string) => key.endsWith("-og-1200.jpg"))).toBe(true);
    expect(storedKeys.some((key: string) => /\.(jpe?g|png)$/i.test(key) && !key.endsWith("-og-1200.jpg"))).toBe(false);
    expect(mocks.createStoreProduct).toHaveBeenCalledWith(
      42,
      7,
      expect.objectContaining({
        title: "تيشيرت قطني",
        status: "active",
        media: [
          expect.objectContaining({
            clientId: "media-1",
            url: expect.stringMatching(
              /^\/manus-storage\/products\/42\/.+-w8\.webp$/
            ),
          }),
        ],
        variants: [
          expect.objectContaining({ color: "أسود", size: "M", stock: 4 }),
        ],
      })
    );
    expect(result).toMatchObject({ id: 7, title: "تيشيرت قطني" });
  });

  it("stops product creation when independent image storage fails", async () => {
    mocks.storagePutExact.mockRejectedValueOnce(new Error("Storage unavailable"));
    const caller = appRouter.createCaller(context());

    await expect(caller.products.create(validProductInput())).rejects.toThrow(
      "Storage unavailable"
    );
    expect(mocks.createStoreProduct).not.toHaveBeenCalled();
  });

  it("returns the database error after images upload when local product persistence fails", async () => {
    mocks.createStoreProduct.mockRejectedValueOnce(
      new Error("Database unavailable")
    );
    const caller = appRouter.createCaller(context());

    await expect(caller.products.create(validProductInput())).rejects.toThrow(
      "Database unavailable"
    );
    expect(mocks.storagePutExact).toHaveBeenCalled();
    expect(mocks.createStoreProduct).toHaveBeenCalledOnce();
  });
});

describe("products management actions", () => {
  it("updates, duplicates, deletes, and exposes an active product through its landing query", async () => {
    const caller = appRouter.createCaller(context());
    const { media, variants, ...editable } = validProductInput();

    const updated = await caller.products.update({
      id: 7,
      ...editable,
      title: "تيشيرت محدّث",
    });
    const duplicate = await caller.products.duplicate({ id: 7 });
    const deleted = await caller.products.delete({ id: 7 });
    const landing = await caller.products.publicGet({ id: 7 });
    const publicList = await caller.products.publicList();

    expect(mocks.updateStoreProduct).toHaveBeenCalledWith(
      7,
      7,
      expect.objectContaining({ title: "تيشيرت محدّث", inventory: 12 })
    );
    expect(mocks.duplicateStoreProduct).toHaveBeenCalledWith(7, 7);
    expect(mocks.deleteStoreProduct).toHaveBeenCalledWith(7, 7);
    expect(mocks.getPublicStoreProduct).toHaveBeenCalledWith(7, 7);
    expect(mocks.listPublicStoreProducts).toHaveBeenCalledOnce();
    expect(updated).toMatchObject({ title: "تيشيرت محدّث" });
    expect(duplicate).toMatchObject({ id: 8 });
    expect(deleted).toEqual({ success: true });
    expect(landing).toMatchObject({ id: 7, status: "active" });
    expect(publicList).toEqual([
      { id: 7, title: "تيشيرت قطني", status: "active" },
    ]);
  });
});

describe("products.patchCodTrust", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refuses to change another store's product and returns NOT_FOUND", async () => {
    mocks.patchStoreProductCodTrust.mockRejectedValueOnce(
      new Error("المنتج غير موجود أو لا تملك صلاحية تعديله.")
    );
    const caller = appRouter.createCaller(context());

    await expect(
      caller.products.patchCodTrust({ id: 99, codTrustScore: "80" })
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "المنتج غير موجود أو لا تملك صلاحية تعديله.",
    });
    expect(mocks.patchStoreProductCodTrust).toHaveBeenCalledWith(7, 99, "80");
  });
});

describe("products.update cannot clear a digital file", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateStoreProduct.mockResolvedValue({ id: 9 });
    mocks.duplicateStoreProduct.mockResolvedValue({ id: 8 });
  });

  it("strips forged file fields instead of forwarding them to the DB", async () => {
    const caller = appRouter.createCaller(context());
    const { media, variants, ...editable } = validProductInput();

    await caller.products.update({
      id: 9,
      ...editable,
      title: "بدون لمس الملف",
      // A malicious/legacy client trying to null or swap the file reference.
      digitalFileStorageKey: null,
      digitalFileUrl: null,
      digitalFileName: null,
    } as any);

    expect(mocks.updateStoreProduct).toHaveBeenCalledWith(
      7,
      9,
      expect.any(Object)
    );
    const payload = mocks.updateStoreProduct.mock.calls[0][2];
    // The schema never carries these fields, so the DB merge keeps the stored
    // file (see server/digitalFileMerge + the live preservation check).
    expect(payload).not.toHaveProperty("digitalFileStorageKey");
    expect(payload).not.toHaveProperty("digitalFileUrl");
    expect(payload).not.toHaveProperty("digitalFileName");
  });

  it("duplicate is the supported way to branch a digital product (file copied in DB)", async () => {
    const caller = appRouter.createCaller(context());
    await caller.products.duplicate({ id: 9 });
    expect(mocks.duplicateStoreProduct).toHaveBeenCalledWith(7, 9);
  });
});

describe("products API never exposes raw paid-file refs", () => {
  const rawDigitalProduct = {
    id: 9,
    title: "دليل",
    productKind: "digital" as const,
    digitalFileName: "guide.pdf",
    digitalFileStorageKey: "digital-products/42/guide_abc123.pdf",
    digitalFileUrl: "/manus-storage/digital-products/42/guide_abc123.pdf",
    images: [],
    variants: [],
    offers: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listStoreProducts.mockResolvedValue([rawDigitalProduct]);
    mocks.getStoreProductById.mockResolvedValue(rawDigitalProduct);
    mocks.duplicateStoreProduct.mockResolvedValue(rawDigitalProduct);
    mocks.patchStoreProductCodTrust.mockResolvedValue(rawDigitalProduct);
    mocks.updateStoreProduct.mockResolvedValue(rawDigitalProduct);
  });

  it("strips digitalFileStorageKey/digitalFileUrl from list/get/duplicate/patch", async () => {
    const caller = appRouter.createCaller(context());
    const [list] = await caller.products.list();
    const get = await caller.products.get({ id: 9 });
    const duplicate = await caller.products.duplicate({ id: 9 });
    const patched = await caller.products.patchCodTrust({
      id: 9,
      codTrustScore: "80",
    });

    for (const product of [list, get, duplicate, patched]) {
      expect(product).not.toHaveProperty("digitalFileStorageKey");
      expect(product).not.toHaveProperty("digitalFileUrl");
      expect(JSON.stringify(product)).not.toContain("digital-products/");
      expect(JSON.stringify(product)).not.toContain("/manus-storage/");
      // Non-sensitive metadata is still available to the dashboard.
      expect((product as { digitalFileName?: string }).digitalFileName).toBe(
        "guide.pdf"
      );
    }
  });
});
