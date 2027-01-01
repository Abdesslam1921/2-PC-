import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  STOREFRONT_TEMPLATE_KEYS,
  TEMPLATE_DEFAULT_CONFIGS,
  validateStorefrontConfig,
  type StorefrontTemplateKey,
} from "../../shared/storefront/storefrontConfig";
import type { Store, User } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import {
  getOnboardingDraftStore,
  getOnboardingUser,
  resolveEffectiveOnboardingStatus,
  updateOnboardingStore,
  updateOnboardingUser,
} from "../onboardingDb";
import { serializeStorePublicSettings } from "../storePublicSettings";
import { readStorePublicSettingsFromStore } from "../storePublicSettings";
import { createStoreWithDefaultStorefront } from "../storeCreation";
import { findStoreSlugConflict, storeSlugSchema } from "../storeSlug";
import { getStorefrontDraft, saveStorefrontDraft } from "../storefrontDb";

const PLAN_CODES = ["free", "trial", "18k", "21k", "24k", "enterprise"] as const;
type PlanCode = (typeof PLAN_CODES)[number];

const ACTIVITY_CODE_PATTERN = /^[a-z][a-z0-9_]*$/;

const stepInput = z.object({
  step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  name: z.string().trim().max(160).optional(),
  slug: z.string().trim().max(80).optional(),
  storeLocale: z.enum(["ar", "en", "fr"]).optional(),
  phone: z.string().trim().max(40).optional(),
  activityCode: z.string().trim().max(64).nullable().optional(),
  templateId: z.string().trim().max(80).optional(),
  selectedPlanCode: z.string().trim().max(64).optional(),
});

function isTemplateKey(value: unknown): value is StorefrontTemplateKey {
  return (
    typeof value === "string" &&
    (STOREFRONT_TEMPLATE_KEYS as readonly string[]).includes(value)
  );
}

function isPlanCode(value: unknown): value is PlanCode {
  return (
    typeof value === "string" && (PLAN_CODES as readonly string[]).includes(value)
  );
}

function languageFromStoreLocale(locale: "ar" | "en" | "fr"): string {
  if (locale === "fr") return "fr";
  if (locale === "en") return "en";
  return "dz-ar";
}

function badRequest(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

function normalizeActivityCode(
  value: string | null | undefined
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 64 || !ACTIVITY_CODE_PATTERN.test(trimmed)) {
    badRequest(
      "نوع النشاط يجب أن يكون رمزًا إنجليزيًا صغيرًا (a-z و0-9 و_) حتى 64 حرفًا."
    );
  }
  return trimmed;
}

async function requireUser(userId: number): Promise<User> {
  const user = await getOnboardingUser(userId);
  if (!user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "يجب تسجيل الدخول." });
  }
  return user;
}

async function buildState(userId: number) {
  const user = await requireUser(userId);
  const onboardingStatus = await resolveEffectiveOnboardingStatus(user);
  const draft = await getOnboardingDraftStore(userId);
  return {
    onboardingStatus,
    currentStep: user.currentStep,
    phone: user.phone,
    activityCode: user.activityCode,
    selectedPlanCode: user.selectedPlanCode,
    preferredLocale: user.preferredLocale,
    storeLocale: draft?.storeLocale ?? null,
    draftStore: draft
      ? {
          id: draft.id,
          name: draft.name,
          slug: draft.slug,
          templateId: draft.templateId,
          storeStatus: draft.storeStatus,
          storeLocale: draft.storeLocale,
        }
      : null,
  };
}

async function applyTemplateToDraftStore(
  store: Store,
  templateId: StorefrontTemplateKey,
  userId: number
): Promise<void> {
  const defaultConfig = TEMPLATE_DEFAULT_CONFIGS[templateId];
  const validated = validateStorefrontConfig(defaultConfig);
  if (!validated.ok || !validated.data) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "قالب المتجر غير صالح.",
    });
  }
  const existing = await getStorefrontDraft(store.id);
  if (existing) {
    try {
      const parsed = JSON.parse(existing.configJson) as {
        templateKey?: unknown;
      };
      if (parsed.templateKey === templateId) return;
    } catch {
      // Corrupt draft is replaced by the selected template below.
    }
  }
  const saved = await saveStorefrontDraft({
    ownerId: userId,
    storeId: store.id,
    configJson: JSON.stringify(validated.data),
    expectedVersion: existing?.concurrencyVersion ?? 0,
    updatedBy: userId,
  });
  if (saved.conflict) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "تم تعديل مسودة الواجهة من جلسة أخرى. أعد المحاولة.",
    });
  }
}

async function markProgress(user: User, step: 1 | 2 | 3 | 4) {
  await updateOnboardingUser(user.id, {
    onboardingStatus:
      user.onboardingStatus === "completed" ? "completed" : "in_progress",
    currentStep: Math.max(user.currentStep ?? 1, step),
  });
}

export const onboardingRouter = router({
  getState: protectedProcedure.query(({ ctx }) => buildState(ctx.user.id)),

  saveStep: protectedProcedure
    .input(stepInput)
    .mutation(async ({ ctx, input }) => {
      const user = await requireUser(ctx.user.id);
      if ((await resolveEffectiveOnboardingStatus(user)) === "completed") {
        badRequest("تم إكمال إعداد المتجر مسبقًا.");
      }

      if (input.step === 1) {
        if (!input.name || input.name.trim().length < 2) {
          badRequest("اسم المتجر مطلوب (حرفان على الأقل).");
        }
        if (!input.slug) badRequest("رابط المتجر مطلوب.");
        const parsedSlug = storeSlugSchema.safeParse(input.slug);
        if (!parsedSlug.success) {
          badRequest(
            parsedSlug.error.issues[0]?.message ??
              "رابط المتجر غير صالح."
          );
        }
        if (!input.storeLocale) {
          badRequest("لغة المتجر مطلوبة (ar أو en أو fr).");
        }
        const slug = parsedSlug.data;
        const draft = await getOnboardingDraftStore(user.id);
        const conflict = await findStoreSlugConflict(slug, draft?.id);
        if (conflict) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "هذا الرابط مستخدم بالفعل.",
          });
        }
        if (draft) {
          await updateOnboardingStore(draft.id, user.id, {
            name: input.name.trim(),
            slug,
            storeLocale: input.storeLocale,
          });
        } else {
          await createStoreWithDefaultStorefront({
            ownerId: user.id,
            name: input.name.trim(),
            slug,
            language: languageFromStoreLocale(input.storeLocale),
            templateId: null,
            storeLocale: input.storeLocale,
            storeStatus: "draft",
            isActive: false,
            bootstrap: "draft",
          });
        }
        await markProgress(user, 1);
        return buildState(user.id);
      }

      if (input.step === 2) {
        const phone = input.phone?.trim() ?? "";
        if (!phone) badRequest("رقم الهاتف مطلوب.");
        if (phone.length > 40) badRequest("رقم الهاتف طويل جدًا.");
        const activityCode = normalizeActivityCode(input.activityCode);
        const draft = await getOnboardingDraftStore(user.id);
        if (!draft) {
          badRequest("أكمل الخطوة الأولى (اسم المتجر والرابط) أولًا.");
        }
        const patch: Parameters<typeof updateOnboardingUser>[1] = { phone };
        if (activityCode !== undefined) patch.activityCode = activityCode;
        await updateOnboardingUser(user.id, patch);
        await markProgress(user, 2);
        return buildState(user.id);
      }

      if (input.step === 3) {
        const templateId = input.templateId;
        if (!templateId || !isTemplateKey(templateId)) {
          badRequest("اختر قالبًا صالحًا للمتجر.");
        }
        const draft = await getOnboardingDraftStore(user.id);
        if (!draft) {
          badRequest("أكمل الخطوة الأولى (اسم المتجر والرابط) أولًا.");
        }
        await updateOnboardingStore(draft.id, user.id, { templateId });
        await applyTemplateToDraftStore(draft, templateId, user.id);
        await markProgress(user, 3);
        return buildState(user.id);
      }

      const selectedPlanCode = input.selectedPlanCode;
      if (!selectedPlanCode || !isPlanCode(selectedPlanCode)) {
        badRequest("اختر خطة صالحة.");
      }
      const draft = await getOnboardingDraftStore(user.id);
      if (!draft) {
        badRequest("أكمل الخطوة الأولى (اسم المتجر والرابط) أولًا.");
      }
      await updateOnboardingUser(user.id, { selectedPlanCode });
      await markProgress(user, 4);
      return buildState(user.id);
    }),

  complete: protectedProcedure.mutation(async ({ ctx }) => {
    const user = await requireUser(ctx.user.id);
    if ((await resolveEffectiveOnboardingStatus(user)) === "completed") {
      return buildState(user.id);
    }

    const draft = await getOnboardingDraftStore(user.id);
    if (!draft) {
      badRequest("لا توجد مسودة Onboarding. أكمل خطوات Onboarding أولًا.");
    }
    if (!draft.name || draft.name.trim().length < 2) {
      badRequest("اسم المتجر مطلوب.");
    }
    const parsedSlug = storeSlugSchema.safeParse(draft.slug);
    if (!parsedSlug.success) {
      badRequest(
        parsedSlug.error.issues[0]?.message ?? "رابط المتجر غير صالح."
      );
    }
    const conflict = await findStoreSlugConflict(parsedSlug.data, draft.id);
    if (conflict) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "هذا الرابط مستخدم بالفعل.",
      });
    }
    const phone = (user.phone ?? "").trim();
    if (!phone) badRequest("رقم الهاتف مطلوب.");
    const templateId = draft.templateId;
    if (!isTemplateKey(templateId)) {
      badRequest("قالب المتجر مطلوب.");
    }
    const selectedPlanCode = user.selectedPlanCode;
    if (!isPlanCode(selectedPlanCode)) {
      badRequest("اختر خطة أولًا.");
    }
    const activityCode = normalizeActivityCode(user.activityCode);
    if (activityCode === undefined) {
      // Stored value is already validated; absent means nullable.
    }

    await applyTemplateToDraftStore(draft, templateId, user.id);

    const currentSettings = readStorePublicSettingsFromStore(draft);
    const syncedSettings = {
      ...currentSettings,
      contact: {
        ...currentSettings.contact,
        phone,
      },
    };
    await updateOnboardingStore(draft.id, user.id, {
      templateId,
      storeStatus: "draft",
      isActive: false,
      storePublicSettings: serializeStorePublicSettings(syncedSettings),
    });
    await updateOnboardingUser(user.id, {
      phone,
      activityCode: activityCode === undefined ? user.activityCode : activityCode,
      selectedPlanCode,
      onboardingStatus: "completed",
      currentStep: 4,
    });
    return buildState(user.id);
  }),
});
