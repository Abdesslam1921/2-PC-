import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { stores } from "../drizzle/schema";
import { getDb } from "./db";

export const storeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(
    /^[a-z0-9][a-z0-9-]*[a-z0-9]$/,
    "الرابط يجب أن يبدأ وينتهي بحرف أو رقم، ويحتوي فقط على أحرف إنجليزية وأرقام وشرطات."
  );

export async function findStoreSlugConflict(
  slug: string,
  excludeStoreId?: number | null
): Promise<{ id: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const condition =
    excludeStoreId == null
      ? eq(stores.slug, slug)
      : and(eq(stores.slug, slug), ne(stores.id, excludeStoreId));
  const [existing] = await db
    .select({ id: stores.id })
    .from(stores)
    .where(condition)
    .limit(1);
  return existing ?? null;
}

export async function isStoreSlugAvailable(
  slug: string,
  excludeStoreId?: number | null
): Promise<boolean> {
  return (await findStoreSlugConflict(slug, excludeStoreId)) === null;
}
