import { evaluatePublishedSnapshots } from "./storefrontSnapshotHealth";
import { logStorefrontNormalization } from "./storefrontNormalizationLog";
import {
  getCachedPublicConfig,
  setCachedPublicConfig,
} from "./storefrontPublicConfigCache";
import { listStorefrontVersionSnapshots } from "./storefrontDb";
import { hasActiveBundle } from "./db";
import {
  TEMPLATE_DEFAULT_CONFIGS,
  ensureOffersSection,
  validateStorefrontConfig,
} from "../shared/storefront/storefrontConfig";
import type { StorefrontConfig } from "../shared/storefront/storefrontConfig";

export type PublicConfigPayload = {
  templateKey: string;
  config: StorefrontConfig;
  storeName: string;
  versionNumber: number | null;
  publishedAt: Date | string | null;
  fallback: boolean;
  fallbackReason: string | null;
  latestVersionNumber: number | null;
};

/**
 * Resolve the newest valid PUBLISHED storefront config for one store.
 *
 * Single source used by both the `storefront.publicConfig` tRPC route and the
 * server-side `<head>` theme injector. Caches per storeId so publish / rollback
 * (which call invalidatePublicConfig) are reflected immediately.
 *
 * A store with NO published version is an anomalous state after 7.2c: public
 * reads serve a READ-ONLY Modern fallback + log and NEVER write (no self-heal
 * on public GETs). Owner paths (dashboard/editor) call the idempotent
 * `ensureDefaultStorefront` self-heal instead.
 */
export async function resolvePublicConfigForStore(store: {
  id: number;
  name: string;
}): Promise<PublicConfigPayload | null> {
  const cached = getCachedPublicConfig<PublicConfigPayload>(store.id);
  if (cached) return cached;
  const versions = await listStorefrontVersionSnapshots(store.id);
  if (!versions.length) {
    console.warn(
      "[storefront] store has no published version — serving read-only Modern fallback",
      store.id
    );
    const validated = validateStorefrontConfig(TEMPLATE_DEFAULT_CONFIGS.modern);
    if (!validated.ok || !validated.data) return null;
    const resolvedFallback = (await hasActiveBundle(store.id))
      ? ensureOffersSection(validated.data)
      : validated.data;
    const fallbackPayload: PublicConfigPayload = {
      templateKey: "modern",
      config: resolvedFallback,
      storeName: store.name,
      versionNumber: null,
      publishedAt: null,
      fallback: true,
      fallbackReason: "no_published_version",
      latestVersionNumber: null,
    };
    setCachedPublicConfig(store.id, fallbackPayload);
    return fallbackPayload;
  }

  const {
    config: validConfig,
    servedVersion,
    health,
    normalization,
  } = evaluatePublishedSnapshots(versions);
  logStorefrontNormalization("publicConfig", store.id, normalization);
  const servedFallback = !health.ok;
  let config: StorefrontConfig;
  if (validConfig) {
    config = validConfig;
  } else {
    config = TEMPLATE_DEFAULT_CONFIGS.modern;
  }
  if (servedFallback) {
    console.warn(
      "[storefront] published snapshot corrupt/invalid — serving",
      validConfig ? `last good v${servedVersion?.versionNumber}` : "Modern fallback",
      store.id,
      health.reason ?? ""
    );
  }

  const resolved = (await hasActiveBundle(store.id))
    ? ensureOffersSection(config)
    : config;
  const payload: PublicConfigPayload = {
    templateKey: resolved.templateKey,
    config: resolved,
    storeName: store.name,
    versionNumber: servedVersion?.versionNumber ?? health.latestVersionNumber,
    publishedAt: servedVersion?.publishedAt ?? versions[0].publishedAt,
    fallback: servedFallback,
    fallbackReason: servedFallback ? health.reason : null,
    latestVersionNumber: health.latestVersionNumber,
  };
  setCachedPublicConfig(store.id, payload);
  return payload;
}
