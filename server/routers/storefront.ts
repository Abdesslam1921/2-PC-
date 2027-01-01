import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { TrpcContext } from "../_core/context";
import {
  protectedProcedure,
  publicProcedure,
  router,
  getStoreId,
} from "../_core/trpc";
import {
  createStorefrontVersion,
  getPublishedStorefront,
  getStorefrontDraft,
  getStorefrontVersionByNumber,
  listStorefrontVersionSnapshots,
  listStorefrontVersions,
  recordStorefrontAuditLog,
  saveStorefrontDraft,
  selfHealStorefrontForOwner,
} from "../storefrontDb";
import { evaluatePublishedSnapshots } from "../storefrontSnapshotHealth";
import { logStorefrontNormalization } from "../storefrontNormalizationLog";
import { isStorefrontVersionConflict } from "../storefrontConcurrency";
import { invalidatePublicConfig } from "../storefrontPublicConfigCache";
import { readStorePublicSettingsFromStore } from "../storePublicSettings";
import {
  resolvePublicConfigForStore,
  type PublicConfigPayload,
} from "../storefrontPublic";
import { processAndStoreImage } from "../media/imageStore";
import { ImageValidationError } from "../media/imageProcess";
import { hasActiveBundle } from "../db";
import { assertStorefrontPublishReady } from "../storefrontPublishReadiness";
import {
  STOREFRONT_TEMPLATE_KEYS,
  TEMPLATE_DEFAULT_CONFIGS,
  ensureOffersSection,
  validateStoredStorefrontConfig,
  validateStorefrontConfig,
} from "../../shared/storefront/storefrontConfig";
import type { StorefrontConfig } from "../../shared/storefront/storefrontConfig";
import type { StorefrontNormalizationReport } from "../../shared/storefront/normalization";

const TEMPLATE_DEFAULTS = TEMPLATE_DEFAULT_CONFIGS;

type TemplateKey = (typeof STOREFRONT_TEMPLATE_KEYS)[number];

/**
 * Seed config for a template.
 *
 * The ACTIVE (published) template keeps its live design when the merchant
 * re-opens it — the built-in defaults here were what made "Edit template"
 * show a stock design instead of the published one. Any other template seeds
 * from its built-in defaults, so every non-active template starts clean.
 */
async function templateSeedConfig(
  storeId: number,
  templateKey: TemplateKey,
  publishedSnapshotJson?: string | null
): Promise<{ config: StorefrontConfig; seededFrom: "published" | "defaults" }> {
  const snapshotJson =
    publishedSnapshotJson === undefined
      ? (await getPublishedStorefront(storeId))?.snapshotJson
      : publishedSnapshotJson;
  if (snapshotJson) {
    try {
      const report: StorefrontNormalizationReport = [];
      const valid = validateStoredStorefrontConfig(
        JSON.parse(snapshotJson),
        report
      );
      logStorefrontNormalization("templateSeedConfig", storeId, report);
      if (valid.ok && valid.data && valid.data.templateKey === templateKey) {
        return { config: valid.data, seededFrom: "published" };
      }
    } catch {
      /* Corrupted snapshot: fall back to defaults instead of failing the edit. */
    }
  }
  const snapshots = await listStorefrontVersionSnapshots(storeId);
  if (Array.isArray(snapshots)) {
    for (const snap of snapshots) {
      try {
        const report: StorefrontNormalizationReport = [];
        const valid = validateStoredStorefrontConfig(
          JSON.parse(snap.snapshotJson),
          report
        );
        logStorefrontNormalization("templateSeedConfig:history", storeId, report);
        if (valid.ok && valid.data && valid.data.templateKey === templateKey) {
          return { config: valid.data, seededFrom: "published" };
        }
      } catch {
        /* Skip corrupted historical snapshot. */
      }
    }
  }
  return { config: TEMPLATE_DEFAULTS[templateKey], seededFrom: "defaults" };
}

const DRAFT_CONFLICT_MESSAGE =
  "غيّرتَ هذه المسودة من جلسة/تبويب آخر. لم نكتب فوق النسخة الأحدث — أعد التحميل ثم أعد المحاولة.";

/** Map the DB's typed version-number conflict to a clear API error (not 500). */
function throwVersionWriteError(error: unknown): never {
  if (isStorefrontVersionConflict(error)) {
    throw new TRPCError({
      code: "CONFLICT",
      message:
        "تعذّر إنشاء الإصدار بسبب عملية نشر/تراجع متزامنة. أعد المحاولة — لم يُفقد أي شيء.",
    });
  }
  throw error;
}

/** Owner-only guard (admin override is allowed but always audited). */
function assertOwner(ctx: TrpcContext) {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
  const storeId = getStoreId(ctx);
  const isOverride = ctx.store ? ctx.store.ownerId !== ctx.user.id : false;
  if (
    isOverride &&
    ctx.user.role !== "admin" &&
    ctx.user.role !== "super_admin"
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "لا تملك صلاحية هذا المتجر.",
    });
  }
  return { storeId, isOverride, userId: ctx.user.id, role: ctx.user.role };
}

/**
 * Activate a template: seed the draft with that template's LAST PUBLISHED
 * design (or its defaults if it was never published) and publish it.
 *
 * Activating the template that is already live is a no-op: it must never
 * overwrite the live design or an in-progress draft with stock defaults.
 */
async function seedAndPublishTemplate(input: {
  templateKey: TemplateKey;
  storeId: number;
  userId: number;
  role: string;
  isOverride: boolean;
  store?: TrpcContext["store"];
}) {
  const currentPublished = await getPublishedStorefront(input.storeId);
  if (currentPublished) {
    try {
      const report: StorefrontNormalizationReport = [];
      const current = validateStoredStorefrontConfig(
        JSON.parse(currentPublished.snapshotJson),
        report
      );
      logStorefrontNormalization("seedAndPublish:published", input.storeId, report);
      if (current.ok && current.data?.templateKey === input.templateKey) {
        return {
          versionNumber: currentPublished.versionNumber,
          templateKey: input.templateKey,
          alreadyActive: true,
        };
      }
    } catch {
      /* Unreadable snapshot: fall through and re-seed the template. */
    }
  }

  await assertStorefrontPublishReady({
    storeId: input.storeId,
    store: input.store,
    draftConfig: { templateKey: input.templateKey },
  });

  const seed = await templateSeedConfig(
    input.storeId,
    input.templateKey,
    currentPublished?.snapshotJson ?? null
  );
  const valid = validateStorefrontConfig(seed.config);
  if (!valid.ok || !valid.data) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  }
  const existing = await getStorefrontDraft(input.storeId);
  const saved = await saveStorefrontDraft({
    ownerId: input.userId,
    storeId: input.storeId,
    configJson: JSON.stringify(valid.data),
    expectedVersion: existing ? existing.concurrencyVersion : 0,
    updatedBy: input.userId,
  });
  if (saved.conflict) {
    // Do not publish a draft that belongs to another editor session.
    throw new TRPCError({ code: "CONFLICT", message: DRAFT_CONFLICT_MESSAGE });
  }
  let versionNumber: number;
  try {
    ({ versionNumber } = await createStorefrontVersion({
      ownerId: input.userId,
      storeId: input.storeId,
      snapshotJson: JSON.stringify(valid.data),
      sourceDraftVersion: saved.version ?? (existing ? existing.concurrencyVersion + 1 : 1),
      publishedBy: input.userId,
      note: `enable ${input.templateKey} (${seed.seededFrom})`,
    }));
  } catch (error) {
    throwVersionWriteError(error);
  }
  invalidatePublicConfig(input.storeId);
  await recordStorefrontAuditLog({
    storeId: input.storeId,
    actorId: input.userId,
    actorRole: input.role,
    isOverride: input.isOverride,
    action: "template_select",
    entityType: "template",
    toVersion: versionNumber,
    metadataJson: JSON.stringify({
      templateKey: input.templateKey,
      seededFrom: seed.seededFrom,
    }),
  });
  return { versionNumber, templateKey: input.templateKey, alreadyActive: false };
}

export const storefrontRouter = router({
  /** Public: the live storefront reads the newest valid PUBLISHED config. */
  publicConfig: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.store) return null;
    return resolvePublicConfigForStore(ctx.store);
  }),

  /** Public: store contact info + legal pages (no config/theme payload). */
  publicSettings: publicProcedure.query(({ ctx }) => {
    if (!ctx.store) return null;
    return {
      storeName: ctx.store.name,
      ...readStorePublicSettingsFromStore(ctx.store),
    };
  }),

  /** Owner: current draft + latest published + history. */
  managed: protectedProcedure.query(async ({ ctx }) => {
    const { storeId, isOverride } = assertOwner(ctx);
    await selfHealStorefrontForOwner(storeId, ctx.user?.id);
    const [draft, published, versions, snapshots] = await Promise.all([
      getStorefrontDraft(storeId),
      getPublishedStorefront(storeId),
      listStorefrontVersions(storeId),
      listStorefrontVersionSnapshots(storeId),
    ]);
    let draftConfig = null;
    if (draft) {
      try {
        const report: StorefrontNormalizationReport = [];
        const v = validateStoredStorefrontConfig(
          JSON.parse(draft.configJson),
          report
        );
        logStorefrontNormalization("managed:draft", storeId, report);
        draftConfig = v.ok ? v.data ?? null : null;
      } catch {
        draftConfig = null;
      }
    }
    let publishedTemplateKey: string | null = null;
    if (published) {
      try {
        const report: StorefrontNormalizationReport = [];
        const v = validateStoredStorefrontConfig(
          JSON.parse(published.snapshotJson),
          report
        );
        logStorefrontNormalization("managed:published", storeId, report);
        publishedTemplateKey = v.ok ? v.data?.templateKey ?? null : null;
      } catch {
        publishedTemplateKey = null;
      }
    }
    /**
     * Health of the published history, used by the editor/dashboard to warn the
     * merchant when the newest published snapshot is corrupt and the store is
     * rendering an earlier version (or the Modern fallback).
     */
    const { health, normalization } = evaluatePublishedSnapshots(snapshots);
    logStorefrontNormalization("managed:publishedHistory", storeId, normalization);
    return {
      isOverride,
      draft: draft
        ? { config: draftConfig, version: draft.concurrencyVersion }
        : null,
      published: published
        ? {
            versionNumber: published.versionNumber,
            publishedAt: published.publishedAt,
            templateKey: publishedTemplateKey,
          }
        : null,
      publishedHealth: health,
      versions,
    };
  }),

  saveDraft: protectedProcedure
    .input(
      z.object({
        config: z.unknown(),
        expectedVersion: z.number().int().min(0),
        /**
         * Explicit "force save my edits" action from the conflict banner. It
         * is an audit marker only: the write still uses compare-and-swap, and
         * a further concurrent change is reported as CONFLICT, never forced.
         */
        force: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { storeId, isOverride, userId, role } = assertOwner(ctx);
      const valid = validateStorefrontConfig(input.config);
      if (!valid.ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: valid.message });
      }
      const result = await saveStorefrontDraft({
        ownerId: userId,
        storeId,
        configJson: JSON.stringify(valid.data),
        expectedVersion: input.expectedVersion,
        updatedBy: userId,
      });
      if (!result.conflict) {
        await recordStorefrontAuditLog({
          storeId,
          actorId: userId,
          actorRole: role,
          isOverride,
          action: input.force ? "draft_force_save" : "draft_save",
          entityType: "draft",
          metadataJson: JSON.stringify({
            version: result.version,
            forced: input.force === true,
            expectedVersion: input.expectedVersion,
          }),
        });
      }
      return result;
    }),

  publish: protectedProcedure
    .input(
      z.object({
        note: z.string().trim().max(255).optional(),
        /**
         * The exact draft version the editor is showing. Publishing a draft
         * the merchant never saw (because another tab saved in between) is
         * refused with CONFLICT instead of silently publishing the newer one.
         */
        expectedDraftVersion: z.number().int().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { storeId, isOverride, userId, role } = assertOwner(ctx);
      const draft = await getStorefrontDraft(storeId);
      if (!draft) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "لا توجد مسودة للنشر.",
        });
      }
      if (draft.concurrencyVersion !== input.expectedDraftVersion) {
        throw new TRPCError({
          code: "CONFLICT",
          message: DRAFT_CONFLICT_MESSAGE,
        });
      }
      let rawDraftConfig: unknown;
      try {
        rawDraftConfig = JSON.parse(draft.configJson);
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "المسودة غير صالحة للنشر.",
        });
      }
      await assertStorefrontPublishReady({
        storeId,
        store: ctx.store,
        draftConfig: rawDraftConfig,
      });
      // A stored draft may predate a schema field removal: normalise first.
      const report: StorefrontNormalizationReport = [];
      const valid = validateStoredStorefrontConfig(rawDraftConfig, report);
      logStorefrontNormalization("publish:draft", storeId, report);
      if (!valid.ok || !valid.data) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "المسودة غير صالحة للنشر.",
        });
      }
      /**
       * A merchant who creates a bundle must get a "الباقات" section in the
       * storefront even if their config predates it (same principle as the
       * categories tiles). The section renders nothing while no bundle is
       * active, so it is harmless to always ensure it.
       */
      const publishConfig = (await hasActiveBundle(storeId))
        ? ensureOffersSection(valid.data)
        : valid.data;
      let versionNumber: number;
      try {
        ({ versionNumber } = await createStorefrontVersion({
          ownerId: userId,
          storeId,
          snapshotJson: JSON.stringify(publishConfig),
          sourceDraftVersion: draft.concurrencyVersion,
          publishedBy: userId,
          note: input.note ?? null,
        }));
      } catch (error) {
        throwVersionWriteError(error);
      }
      invalidatePublicConfig(storeId);
      await recordStorefrontAuditLog({
        storeId,
        actorId: userId,
        actorRole: role,
        isOverride,
        action: "publish",
        entityType: "version",
        toVersion: versionNumber,
        metadataJson: JSON.stringify({ templateKey: valid.data.templateKey }),
      });
      return { versionNumber };
    }),

  rollback: protectedProcedure
    .input(z.object({ versionNumber: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const { storeId, isOverride, userId, role } = assertOwner(ctx);
      const source = await getStorefrontVersionByNumber(
        storeId,
        input.versionNumber
      );
      if (!source) {
        throw new TRPCError({ code: "NOT_FOUND", message: "الإصدار غير موجود." });
      }
      let rawSourceSnapshot: unknown;
      try {
        rawSourceSnapshot = JSON.parse(source.snapshotJson);
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "الإصدار المصدر غير صالح.",
        });
      }
      await assertStorefrontPublishReady({
        storeId,
        store: ctx.store,
        draftConfig: rawSourceSnapshot,
      });
      // The source snapshot may be old: normalise removed fields before validating.
      const report: StorefrontNormalizationReport = [];
      const valid = validateStoredStorefrontConfig(rawSourceSnapshot, report);
      logStorefrontNormalization("rollback:source", storeId, report);
      if (!valid.ok || !valid.data) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "الإصدار المصدر غير صالح.",
        });
      }
      // Rollback never mutates history: it creates a NEW equivalent version.
      let versionNumber: number;
      try {
        ({ versionNumber } = await createStorefrontVersion({
          ownerId: userId,
          storeId,
          snapshotJson: JSON.stringify(valid.data),
          sourceDraftVersion: null,
          publishedBy: userId,
          note: `rollback to v${input.versionNumber}`,
        }));
      } catch (error) {
        throwVersionWriteError(error);
      }
      invalidatePublicConfig(storeId);
      /**
       * Also restore the DRAFT to the rolled-back config so the editor reflects
       * it — but never overwrite a newer draft written by another tab. In that
       * case the publish (new version) stands and the draft conflict is
       * reported explicitly, so the merchant can reload and decide.
       */
      const draft = await getStorefrontDraft(storeId);
      const saved = await saveStorefrontDraft({
        ownerId: userId,
        storeId,
        configJson: JSON.stringify(valid.data),
        expectedVersion: draft ? draft.concurrencyVersion : 0,
        updatedBy: userId,
      });
      await recordStorefrontAuditLog({
        storeId,
        actorId: userId,
        actorRole: role,
        isOverride,
        action: "rollback",
        entityType: "version",
        fromVersion: input.versionNumber,
        toVersion: versionNumber,
        metadataJson: JSON.stringify({ draftConflict: saved.conflict }),
      });
      return {
        versionNumber,
        draftConflict: saved.conflict,
        draftVersion: saved.conflict
          ? saved.currentVersion ?? draft?.concurrencyVersion ?? 0
          : saved.version ?? 0,
        config: valid.data,
      };
    }),

  /** Upload a storefront asset (image) through the existing storage pipeline. */
  uploadAsset: protectedProcedure
    .input(
      z.object({
        fileName: z.string().trim().max(160),
        dataUrl: z.string().max(8_000_000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { storeId } = assertOwner(ctx);
      const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(
        input.dataUrl
      );
      if (!match) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "صيغة الصورة غير صالحة.",
        });
      }
      const buffer = Buffer.from(match[2], "base64");
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "حجم الصورة يتجاوز 5MB.",
        });
      }
      try {
        const stored = await processAndStoreImage(buffer, {
          prefix: `storefront/${storeId}`,
          fileName: input.fileName,
        });
        return {
          url: stored.url,
          width: stored.width,
          height: stored.height,
          originalBytes: stored.originalBytes,
          optimizedBytes: stored.masterBytes,
          ogUrl: stored.og.url,
          sizes: stored.variants.map(variant => ({
            width: variant.width,
            height: variant.height,
            url: variant.url,
          })),
        };
      } catch (error) {
        if (error instanceof ImageValidationError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
        }
        throw error;
      }
    }),

  /**
   * Preview-only: the validated default config of every approved template.
   * Read-only, never persisted — used to render real template previews.
   */
  templateDefaults: protectedProcedure.query(() => {
    const out: Record<string, unknown> = {};
    for (const key of STOREFRONT_TEMPLATE_KEYS) {
      const valid = validateStorefrontConfig(TEMPLATE_DEFAULTS[key]);
      if (valid.ok && valid.data) out[key] = valid.data;
    }
    return out;
  }),

  /**
   * Open a template for editing: seeds the DRAFT (never publishes).
   *
   * - Draft already for this template  -> return it (keeps unpublished work).
   * - Otherwise seed from this template's LAST PUBLISHED design, so the editor
   *   shows what is actually live; built-in defaults only for a template that
   *   was never published.
   */
  startEditing: protectedProcedure
    .input(z.object({ templateKey: z.enum(STOREFRONT_TEMPLATE_KEYS) }))
    .mutation(async ({ ctx, input }) => {
      const { storeId, isOverride, userId, role } = assertOwner(ctx);
      await selfHealStorefrontForOwner(storeId, userId);
      const existing = await getStorefrontDraft(storeId);
      let existingKey: string | null = null;
      let existingConfig: unknown = null;
      if (existing) {
        try {
          const report: StorefrontNormalizationReport = [];
          const v = validateStoredStorefrontConfig(
            JSON.parse(existing.configJson),
            report
          );
          logStorefrontNormalization("startEditing:draft", storeId, report);
          existingKey = v.ok ? v.data?.templateKey ?? null : null;
          existingConfig = v.ok ? v.data ?? null : null;
        } catch {
          existingKey = null;
        }
      }
      if (existing && existingKey === input.templateKey) {
        return {
          templateKey: input.templateKey,
          version: existing.concurrencyVersion,
          changed: false,
          seededFrom: "draft" as const,
          config: existingConfig,
        };
      }
      const seed = await templateSeedConfig(storeId, input.templateKey);
      const valid = validateStorefrontConfig(seed.config);
      if (!valid.ok || !valid.data) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      }
      const saved = await saveStorefrontDraft({
        ownerId: userId,
        storeId,
        configJson: JSON.stringify(valid.data),
        expectedVersion: existing ? existing.concurrencyVersion : 0,
        updatedBy: userId,
      });
      if (saved.conflict) {
        // Another tab saved while the merchant was choosing a template.
        throw new TRPCError({ code: "CONFLICT", message: DRAFT_CONFLICT_MESSAGE });
      }
      await recordStorefrontAuditLog({
        storeId,
        actorId: userId,
        actorRole: role,
        isOverride,
        action: "draft_template_switch",
        entityType: "draft",
        metadataJson: JSON.stringify({
          templateKey: input.templateKey,
          seededFrom: seed.seededFrom,
        }),
      });
      return {
        templateKey: input.templateKey,
        version: saved.version ?? 0,
        changed: true,
        seededFrom: seed.seededFrom,
        config: valid.data,
      };
    }),

  /** One-click opt-in for any approved template (publishes immediately). */
  enableTemplate: protectedProcedure
    .input(z.object({ templateKey: z.enum(STOREFRONT_TEMPLATE_KEYS) }))
      .mutation(async ({ ctx, input }) => {
        const guard = assertOwner(ctx);
        return seedAndPublishTemplate({
          templateKey: input.templateKey,
          store: ctx.store,
          ...guard,
        });
      }),

  /** Backward-compatible alias: enable Modern. */
  enableModern: protectedProcedure.mutation(async ({ ctx }) => {
    const guard = assertOwner(ctx);
    return seedAndPublishTemplate({
      templateKey: "modern",
      store: ctx.store,
      ...guard,
    });
  }),
});
