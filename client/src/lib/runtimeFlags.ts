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

/**
 * Server-injected boolean flag (`<meta name="app-buyer-chat">`) indicating
 * whether the storefront buyer chatbot is enabled and ready on the server.
 * When the meta tag is absent (unit tests / dev without injection) it keeps
 * its previous behavior; the API remains authoritative.
 */
export function isBuyerChatUiEnabled(): boolean {
  if (!isAiUiEnabled()) return false;
  if (typeof document === "undefined") return true;
  const meta = document.querySelector('meta[name="app-buyer-chat"]');
  if (!meta) return true;
  return meta.getAttribute("content") === "enabled";
}
