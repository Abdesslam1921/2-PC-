/**
 * Single DB-layer entry point for creating a store row.
 *
 * Every store-insert path (owner store creation, auto-created store for a new
 * owner, scripts) must go through this helper so the store and its initial
 * published Modern storefront are created atomically. `storeCreation.test.ts`
 * fails if any other `insert(stores)` / `INSERT INTO stores` path appears.
 */
import { eq } from "drizzle-orm";
import { stores, type Store } from "../drizzle/schema";
import { getDb } from "./db";
import {
  ensureDefaultStorefront,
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
  storefront?: Pick<EnsureDefaultStorefrontOptions, "source" | "note" | "runId">;
};

export async function createStoreWithDefaultStorefront(
  input: CreateStoreInput
): Promise<Store> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const store = await db.transaction(async tx => {
    const [created] = await tx.insert(stores).values({
      ownerId: input.ownerId,
      name: input.name,
      slug: input.slug,
      language: input.language ?? "dz-ar",
      templateId: input.templateId ?? null,
      aiStyleConfig: input.aiStyleConfig ?? null,
      isActive: input.isActive ?? true,
    });
    const id = Number(created?.insertId);
    if (!id) throw new Error("Failed to create store");

    await ensureDefaultStorefront(id, {
      executor: tx as unknown as StorefrontDb,
      source: input.storefront?.source ?? "store_creation",
      note: input.storefront?.note,
      runId: input.storefront?.runId,
      actorId: input.ownerId,
      actorRole: "owner",
    });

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
