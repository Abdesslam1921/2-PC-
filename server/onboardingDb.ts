import { and, asc, eq, inArray } from "drizzle-orm";
import {
  storefrontVersions,
  stores,
  users,
  type Store,
  type User,
} from "../drizzle/schema";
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

export async function ownerHasWorkingStore(ownerId: number): Promise<boolean> {
  try {
    const db = await getDb();
    if (!db) return false;
    const mine = await db
      .select({
        id: stores.id,
        isActive: stores.isActive,
        storeStatus: stores.storeStatus,
      })
      .from(stores)
      .where(eq(stores.ownerId, ownerId));
    if (!mine?.length) return false;
    if (mine.some(store => store.isActive || store.storeStatus !== "draft")) {
      return true;
    }
    const [published] = await db
      .select({ id: storefrontVersions.id })
      .from(storefrontVersions)
      .where(
        inArray(
          storefrontVersions.storeId,
          mine.map(store => store.id)
        )
      )
      .limit(1);
    return Boolean(published);
  } catch {
    return false;
  }
}

export async function resolveEffectiveOnboardingStatus(
  user: Pick<User, "id" | "onboardingStatus">
): Promise<User["onboardingStatus"]> {
  if (user.onboardingStatus === "completed") return "completed";
  if (await ownerHasWorkingStore(user.id)) return "completed";
  return user.onboardingStatus;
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
