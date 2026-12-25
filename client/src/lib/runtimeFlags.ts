/**
 * Server-injected runtime flag (`<meta name="app-ai-features">`).
 * When the meta tag is absent (unit tests / dev without injection) the UI
 * keeps its previous behavior; the API remains authoritative via
 * AI_FEATURES_ENABLED on the server.
 */
export function isAiUiEnabled(): boolean {
  if (typeof document === "undefined") return true;
  const meta = document.querySelector('meta[name="app-ai-features"]');
  if (!meta) return true;
  return meta.getAttribute("content") !== "disabled";
}
