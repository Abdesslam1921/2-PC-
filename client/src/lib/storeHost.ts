/**
 * Server-injected host marker (`<meta name="app-store-host">`).
 * When the marker is absent (unit tests), the main SaaS origin is assumed.
 */
export function isStoreHostPage(): boolean {
  if (typeof document === "undefined") return false;
  const meta = document.querySelector('meta[name="app-store-host"]');
  return meta?.getAttribute("content") === "store";
}
