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
 * server-side `<head>` theme injector. Returns null when the store has no
 * published version (legacy coexistence), and caches per storeId so publish /
 * rollback (which call invalidatePublicConfig) are reflected immediately.
 */
export async function resolvePublicConfigForStore(store: {
  id: number;
  name: string;
}): Promise<PublicConfigPayload | null> {
  const cached = getCachedPublicConfig<PublicConfigPayload>(store.id);
  if (cached) return cached;
  const versions = await listStorefrontVersionSnapshots(store.id);
  if (!versions.length) return null;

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
