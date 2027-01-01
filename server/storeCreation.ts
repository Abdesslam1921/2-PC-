/**
 * Single DB-layer entry point for creating a store row.
 *
 * Every store-insert path (owner store creation, onboarding draft, scripts)
 * must go through this helper so the store and its initial storefront state
 * are created atomically. `storeCreation.test.ts` fails if any other
 * `insert(stores)` / `INSERT INTO stores` path appears.
 */
import { eq } from "drizzle-orm";
import { stores, type Store } from "../drizzle/schema";
import { getDb } from "./db";
import {
  ensureDefaultStorefront,
  ensureDraftStorefront,
  type EnsureDefaultStorefrontOptions,
  type StorefrontDb,
} from "./storefrontDb";
import { invalidatePublicConfig } from "./storefrontPublicConfigCache";

export type CreateStoreInput = {
  ownerId: number;
  name: string;
  slug: string;
  language?: string;
  templateId?: string | null;
  aiStyleConfig?: string | null;
  isActive?: boolean;
  storeStatus?: "draft" | "active" | "suspended" | "archived";
  storeLocale?: "ar" | "en" | "fr";
  bootstrap?: "published" | "draft";
  storefront?: Pick<EnsureDefaultStorefrontOptions, "source" | "note" | "runId">;
};

export async function createStoreWithDefaultStorefront(
  input: CreateStoreInput
): Promise<Store> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const bootstrap = input.bootstrap ?? "published";
  const storeStatus =
    input.storeStatus ?? (input.isActive === false ? "draft" : "active");

  const store = await db.transaction(async tx => {
    const [created] = await tx.insert(stores).values({
      ownerId: input.ownerId,
      name: input.name,
      slug: input.slug,
      language: input.language ?? "dz-ar",
      templateId: input.templateId ?? null,
      aiStyleConfig: input.aiStyleConfig ?? null,
      storeLocale: input.storeLocale ?? "ar",
      storeStatus,
      isActive: input.isActive ?? true,
    });
    const id = Number(created?.insertId);
    if (!id) throw new Error("Failed to create store");

    if (bootstrap === "draft") {
      await ensureDraftStorefront(id, {
        executor: tx as unknown as StorefrontDb,
        templateKey: input.templateId ?? null,
        actorId: input.ownerId,
      });
    } else {
      await ensureDefaultStorefront(id, {
        executor: tx as unknown as StorefrontDb,
        source: input.storefront?.source ?? "store_creation",
        note: input.storefront?.note,
        runId: input.storefront?.runId,
        actorId: input.ownerId,
        actorRole: "owner",
      });
    }

    const [row] = await tx
      .select()
      .from(stores)
      .where(eq(stores.id, id))
      .limit(1);
    if (!row) throw new Error("Failed to load created store");
    return row;
  });

  invalidatePublicConfig(store.id);
  return store;
}
