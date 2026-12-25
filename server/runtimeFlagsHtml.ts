import { isAiEnabled } from "./_core/aiFeatures";

export const AI_FEATURES_META_NAME = "app-ai-features";

export function buildAiFeaturesMeta(
  env: NodeJS.ProcessEnv = process.env
): string {
  const content = isAiEnabled(env) ? "enabled" : "disabled";
  return `<meta name="${AI_FEATURES_META_NAME}" content="${content}">`;
}

export function injectAiFeaturesMeta(
  html: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const withoutExisting = html.replace(
    new RegExp(
      `<meta\\s+name=["']${AI_FEATURES_META_NAME}["'][^>]*>\\s*`,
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
