// Single switch for the main/LCP image fetchPriority hint. Disabled by default:
// earlier measurement (6.28s → 8.21s) showed `fetchpriority=high` can regress
// LCP; it must not be enabled by default before the 7.7 measurement.
export const ENABLE_LCP_FETCH_PRIORITY_HIGH =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> })
    .env?.VITE_LCP_FETCH_PRIORITY_HIGH === "1";

export const LCP_FETCH_PRIORITY: "high" | undefined =
  ENABLE_LCP_FETCH_PRIORITY_HIGH ? "high" : undefined;
