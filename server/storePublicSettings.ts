import {
  EMPTY_STORE_PUBLIC_SETTINGS,
  STORE_PUBLIC_SETTINGS_KEY,
  normalizeStorePublicSettings,
  type StorePublicSettings,
} from "../shared/storefront/storePublicSettings";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseSettingsColumn(
  raw: string | null | undefined
): StorePublicSettings | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    return normalizeStorePublicSettings(parsed);
  } catch {
    return null;
  }
}

function readLegacyAiStyleConfig(
  aiStyleConfig: string | null | undefined
): StorePublicSettings | null {
  if (!aiStyleConfig) return null;
  try {
    const parsed: unknown = JSON.parse(aiStyleConfig);
    if (!isPlainObject(parsed)) return null;
    if (!(STORE_PUBLIC_SETTINGS_KEY in parsed)) return null;
    return normalizeStorePublicSettings(parsed[STORE_PUBLIC_SETTINGS_KEY]);
  } catch {
    return null;
  }
}

/**
 * Store contact + legal pages live in `stores.storePublicSettings` (JSON text).
 * The legacy `stores.aiStyleConfig` location is read only as a fallback for
 * rows that have not been migrated yet; writes always target the new column.
 */
export function readStorePublicSettings(
  storePublicSettings: string | null | undefined,
  legacyAiStyleConfig?: string | null
): StorePublicSettings {
  return (
    parseSettingsColumn(storePublicSettings) ??
    readLegacyAiStyleConfig(legacyAiStyleConfig) ??
    EMPTY_STORE_PUBLIC_SETTINGS
  );
}

export function readStorePublicSettingsFromStore(
  store:
    | {
        storePublicSettings?: string | null;
        aiStyleConfig?: string | null;
      }
    | null
    | undefined
): StorePublicSettings {
  if (!store) return EMPTY_STORE_PUBLIC_SETTINGS;
  return readStorePublicSettings(
    store.storePublicSettings,
    store.aiStyleConfig
  );
}

export function serializeStorePublicSettings(
  settings: StorePublicSettings
): string {
  return JSON.stringify(normalizeStorePublicSettings(settings));
}
