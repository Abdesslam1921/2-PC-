import { isAiEnabled } from "./_core/aiFeatures";
import { resolveAiFeature } from "./_core/ai/features";

export const AI_FEATURES_META_NAME = "app-ai-features";
export const BUYER_CHAT_META_NAME = "app-buyer-chat";

/**
 * Exposes only a boolean availability flag for the public buyer chat widget
 * (never leaks API keys, provider details, or .env values).
 */
export function isBuyerChatAvailable(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (!isAiEnabled(env)) return false;
  const resolved = resolveAiFeature("chat_buyer", env);
  return resolved.enabled && resolved.providerValid && Boolean(resolved.apiKey);
}

export function buildAiFeaturesMeta(
  env: NodeJS.ProcessEnv = process.env
): string {
  const aiContent = isAiEnabled(env) ? "enabled" : "disabled";
  const buyerChatContent = isBuyerChatAvailable(env) ? "enabled" : "disabled";
  return `<meta name="${AI_FEATURES_META_NAME}" content="${aiContent}"><meta name="${BUYER_CHAT_META_NAME}" content="${buyerChatContent}">`;
}

export function injectAiFeaturesMeta(
  html: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const withoutExisting = html.replace(
    new RegExp(
      `<meta\\s+name=["'](?:${AI_FEATURES_META_NAME}|${BUYER_CHAT_META_NAME})["'][^>]*>\\s*`,
      "gi"
    ),
    ""
  );
  const meta = buildAiFeaturesMeta(env);
  if (/<\/head>/i.test(withoutExisting)) {
    return withoutExisting.replace(/<\/head>/i, `${meta}</head>`);
  }
  return `${withoutExisting}${meta}`;
}
