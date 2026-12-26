import {
  EMPTY_STORE_PUBLIC_SETTINGS,
  STORE_PUBLIC_SETTINGS_KEY,
  normalizeStorePublicSettings,
  type StorePublicSettings,
} from "../shared/storefront/storePublicSettings";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Store contact + legal pages live inside the existing `stores.aiStyleConfig`
 * JSON column under `storePublicSettings` (no schema migration). Unknown keys
 * written by other features are always preserved on write.
 */
export function readStorePublicSettings(
  aiStyleConfig: string | null | undefined
): StorePublicSettings {
  if (!aiStyleConfig) return EMPTY_STORE_PUBLIC_SETTINGS;
  try {
    const parsed: unknown = JSON.parse(aiStyleConfig);
    if (!isPlainObject(parsed)) return EMPTY_STORE_PUBLIC_SETTINGS;
    if (!(STORE_PUBLIC_SETTINGS_KEY in parsed)) {
      return EMPTY_STORE_PUBLIC_SETTINGS;
    }
    return normalizeStorePublicSettings(parsed[STORE_PUBLIC_SETTINGS_KEY]);
  } catch {
    return EMPTY_STORE_PUBLIC_SETTINGS;
  }
}

export function writeStorePublicSettings(
  existing: string | null | undefined,
  settings: StorePublicSettings
): string {
  let base: Record<string, unknown> = {};
  if (existing) {
    try {
      const parsed: unknown = JSON.parse(existing);
      if (isPlainObject(parsed)) base = parsed;
    } catch {
      /* corrupt JSON: replace with a clean object */
    }
  }
  base[STORE_PUBLIC_SETTINGS_KEY] = normalizeStorePublicSettings(settings);
  return JSON.stringify(base);
}
