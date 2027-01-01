import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { storeProducts, stores, type Store } from "../drizzle/schema";
import { STOREFRONT_TEMPLATE_KEYS } from "../shared/storefront/storefrontConfig";
import { getDb } from "./db";
import { readStorePublicSettingsFromStore } from "./storePublicSettings";

export function extractPublishTemplateKey(config: unknown): string | null {
  if (!config || typeof config !== "object") return null;
  const templateKey = (config as { templateKey?: unknown }).templateKey;
  if (typeof templateKey !== "string") return null;
  return (STOREFRONT_TEMPLATE_KEYS as readonly string[]).includes(templateKey)
    ? templateKey
    : null;
}

export async function hasVisibleRealProduct(
  storeId: number
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db
    .select({ id: storeProducts.id })
    .from(storeProducts)
    .where(
      and(
        eq(storeProducts.storeId, storeId),
        eq(storeProducts.status, "active")
      )
    )
    .limit(1);
  return Boolean(row);
}

export async function assertStorefrontPublishReady(params: {
  storeId: number;
  draftConfig: unknown;
  store?: Store | null;
}): Promise<void> {
  if (!extractPublishTemplateKey(params.draftConfig)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "قالب المتجر غير مختار. اختر قالبًا قبل النشر.",
    });
  }

  let store = params.store ?? null;
  if (!store) {
    const db = await getDb();
    if (!db) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "قاعدة البيانات غير متاحة حاليًا.",
      });
    }
    const [row] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, params.storeId))
      .limit(1);
    store = row ?? null;
  }

  const phone = store
    ? readStorePublicSettingsFromStore(store).contact.phone.trim()
    : "";
  if (!phone) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "رقم هاتف المتجر مطلوب قبل النشر.",
    });
  }

  if (!(await hasVisibleRealProduct(params.storeId))) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "أضف منتجًا حقيقيًا ظاهرًا واحدًا على الأقل قبل النشر.",
    });
  }
}
