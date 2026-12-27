import fs from "node:fs";
import path from "node:path";
import type { AiFeature, AiPromptGuide } from "./features";
import { AI_FEATURE_MAP } from "./features";

type CacheEntry = { mtimeMs: number; content: string };

const cache = new Map<string, CacheEntry>();

export function promptsDir(): string {
  return path.resolve(process.cwd(), "prompts");
}

export function promptFilePath(guide: AiPromptGuide): string {
  return path.join(promptsDir(), `${guide}.md`);
}

/**
 * Loads a prompt guide from prompts/<guide>.md. The file is re-read whenever its
 * mtime changes, so editing the markdown takes effect without code changes.
 * Missing/unreadable files degrade to an empty guide instead of crashing the
 * feature (the base system prompt still applies).
 */
export function loadPromptGuide(guide: AiPromptGuide): string {
  const filePath = promptFilePath(guide);
  try {
    const stat = fs.statSync(filePath);
    const cached = cache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) return cached.content;
    const content = fs.readFileSync(filePath, "utf8").trim();
    cache.set(filePath, { mtimeMs: stat.mtimeMs, content });
    return content;
  } catch {
    return "";
  }
}

export function loadFeaturePromptGuides(feature: AiFeature): string[] {
  const definition = AI_FEATURE_MAP[feature];
  if (!definition) return [];
  return definition.prompts
    .map(guide => loadPromptGuide(guide))
    .filter(text => text.length > 0);
}

export function composeSystemPrompt(
  basePrompt: string,
  guides: string[]
): string {
  const parts = [basePrompt.trim(), ...guides.map(guide => guide.trim())].filter(
    Boolean
  );
  return parts.join("\n\n---\n\n");
}

export function systemPromptForFeature(
  feature: AiFeature,
  basePrompt: string
): string {
  return composeSystemPrompt(basePrompt, loadFeaturePromptGuides(feature));
}

/** Test helper: forget cached guide contents. */
export function clearPromptCache(): void {
  cache.clear();
}
