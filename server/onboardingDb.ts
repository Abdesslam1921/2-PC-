import { and, asc, eq } from "drizzle-orm";
import { stores, users, type Store, type User } from "../drizzle/schema";
import { getDb } from "./db";

export type OnboardingUserPatch = Partial<
  Pick<
    User,
    | "onboardingStatus"
    | "currentStep"
    | "phone"
    | "activityCode"
    | "selectedPlanCode"
    | "trialUsed"
    | "trialUsedAt"
  >
>;

export type OnboardingStorePatch = Partial<
  Pick<
    Store,
    | "name"
    | "slug"
    | "templateId"
    | "storeLocale"
    | "storeStatus"
    | "isActive"
    | "storePublicSettings"
  >
>;

export async function getOnboardingUser(userId: number): Promise<User | null> {
  const db = await getDb();
  if (!db) return null;
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user ?? null;
}

export async function getOnboardingDraftStore(
  ownerId: number
): Promise<Store | null> {
  const db = await getDb();
  if (!db) return null;
  const [store] = await db
    .select()
    .from(stores)
    .where(and(eq(stores.ownerId, ownerId), eq(stores.storeStatus, "draft")))
    .orderBy(asc(stores.createdAt))
    .limit(1);
  return store ?? null;
}

export async function updateOnboardingUser(
  userId: number,
  patch: OnboardingUserPatch
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(users).set(patch).where(eq(users.id, userId));
}

export async function updateOnboardingStore(
  storeId: number,
  ownerId: number,
  patch: OnboardingStorePatch
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db
    .update(stores)
    .set(patch)
    .where(and(eq(stores.id, storeId), eq(stores.ownerId, ownerId)));
}
