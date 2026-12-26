import { describe, expect, it } from "vitest";
import type { TrpcContext } from "../_core/context";
import { appRouter } from "../routers";

function context(store: TrpcContext["store"]): TrpcContext {
  return {
    user: null,
    store,
    storeId: store?.id ?? null,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const store = {
  id: 5,
  ownerId: 42,
  name: "متجر الخصوصية",
  slug: "privacy-store",
  language: "dz-ar",
  templateId: null,
  aiStyleConfig: JSON.stringify({
    storePublicSettings: {
      contact: {
        phone: "0550111222",
        email: "privacy@example.com",
        address: "وهران",
        rc: "RC-55",
        nif: "NIF-55",
      },
      legal: {
        privacy: "سياسة الخصوصية",
        terms: "الشروط",
        returns: "الإرجاع",
      },
    },
  }),
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
} as TrpcContext["store"];

describe("storefront.publicSettings", () => {
  it("returns only the resolved store's contact and legal settings", async () => {
    const caller = appRouter.createCaller(context(store));
    const result = await caller.storefront.publicSettings();
    expect(result).toMatchObject({
      storeName: "متجر الخصوصية",
      contact: {
        phone: "0550111222",
        email: "privacy@example.com",
        rc: "RC-55",
        nif: "NIF-55",
      },
      legal: { privacy: "سياسة الخصوصية" },
    });
    expect(JSON.stringify(result)).not.toContain("primaryColor");
  });

  it("fails closed without a resolved store", async () => {
    const caller = appRouter.createCaller(context(null));
    await expect(caller.storefront.publicSettings()).resolves.toBeNull();
  });
});
