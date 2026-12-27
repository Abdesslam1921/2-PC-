import { TRPCError } from "@trpc/server";
import { parseBooleanFlag } from "../authPolicy";

export type AiFeature =
  | "chat_owner"
  | "chat_buyer"
  | "media_buying"
  | "profitability_ai"
  | "template_ai"
  | "landing_ai"
  | "landing_image"
  | "shark_cod_ai"
  | "ab_testing";

export type AiProviderId = "google" | "openai" | "anthropic" | "deepseek";

export type AiPromptGuide = "darija-dz" | "landing-page";

export type AiFeatureTier = "heavy" | "light" | "image";

export type AiFeatureDefinition = {
  key: AiFeature;
  envPrefix: string;
  labelAr: string;
  tier: AiFeatureTier;
  prompts: AiPromptGuide[];
  defaultRateLimit15m: number;
  defaultMonthlyCap: number;
  publicFacing: boolean;
};

export const AI_FEATURES: readonly AiFeatureDefinition[] = [
  {
    key: "chat_owner",
    envPrefix: "CHAT_OWNER",
    labelAr: "شات المالك (مساعد لوحة التحكم)",
    tier: "light",
    prompts: ["darija-dz"],
    defaultRateLimit15m: 60,
    defaultMonthlyCap: 1000,
    publicFacing: false,
  },
  {
    key: "chat_buyer",
    envPrefix: "CHAT_BUYER",
    labelAr: "شات الزبون العام (واجهة المتجر)",
    tier: "light",
    prompts: ["darija-dz"],
    defaultRateLimit15m: 20,
    defaultMonthlyCap: 1500,
    publicFacing: true,
  },
  {
    key: "media_buying",
    envPrefix: "MEDIA_BUYING",
    labelAr: "مستشار الإعلانات ومسودة الحملات (Meta Ads)",
    tier: "heavy",
    prompts: ["darija-dz"],
    defaultRateLimit15m: 60,
    defaultMonthlyCap: 600,
    publicFacing: false,
  },
  {
    key: "profitability_ai",
    envPrefix: "PROFITABILITY_AI",
    labelAr: "تحليل ربحية الحملات",
    tier: "light",
    prompts: [],
    defaultRateLimit15m: 60,
    defaultMonthlyCap: 600,
    publicFacing: false,
  },
  {
    key: "template_ai",
    envPrefix: "TEMPLATE_AI",
    labelAr: "توليد القوالب والهوية البصرية للمتجر",
    tier: "heavy",
    prompts: [],
    defaultRateLimit15m: 30,
    defaultMonthlyCap: 200,
    publicFacing: false,
  },
  {
    key: "landing_ai",
    envPrefix: "LANDING_AI",
    labelAr: "مولد صفحات الهبوط (النصوص والتصميم)",
    tier: "heavy",
    prompts: ["landing-page", "darija-dz"],
    defaultRateLimit15m: 20,
    defaultMonthlyCap: 200,
    publicFacing: false,
  },
  {
    key: "landing_image",
    envPrefix: "LANDING_IMAGE",
    labelAr: "توليد صور مشاهد صفحات الهبوط",
    tier: "image",
    prompts: ["landing-page"],
    defaultRateLimit15m: 100,
    defaultMonthlyCap: 1000,
    publicFacing: false,
  },
  {
    key: "shark_cod_ai",
    envPrefix: "SHARK_COD_AI",
    labelAr: "توصيات Shark COD وفحص CRO",
    tier: "light",
    prompts: ["darija-dz"],
    defaultRateLimit15m: 60,
    defaultMonthlyCap: 600,
    publicFacing: false,
  },
  {
    key: "ab_testing",
    envPrefix: "AB_TESTING",
    labelAr: "توليد متغيرات اختبار A/B",
    tier: "light",
    prompts: ["darija-dz", "landing-page"],
    defaultRateLimit15m: 60,
    defaultMonthlyCap: 300,
    publicFacing: false,
  },
] as const;

export const AI_FEATURE_MAP: Record<AiFeature, AiFeatureDefinition> =
  Object.fromEntries(AI_FEATURES.map(def => [def.key, def])) as Record<
    AiFeature,
    AiFeatureDefinition
  >;

export const AI_PROVIDER_API_KEY_ENV: Record<AiProviderId, string> = {
  google: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
};

export const AI_PROVIDER_LABEL: Record<AiProviderId, string> = {
  google: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
  deepseek: "DeepSeek",
};

const PROVIDER_ALIASES: Record<string, AiProviderId> = {
  google: "google",
  gemini: "google",
  "google-gemini": "google",
  openai: "openai",
  anthropic: "anthropic",
  claude: "anthropic",
  deepseek: "deepseek",
};

export const DEFAULT_MODEL_BY_TIER: Record<AiFeatureTier, string> = {
  heavy: "gemini-3.8-flash",
  light: "gemini-3.5-flash-lite",
  image: "gemini-3.1-flash-lite-image",
};

export const PROVIDER_FALLBACK_MODEL: Record<AiProviderId, string> = {
  google: "gemini-3.5-flash-lite",
  openai: "gpt-6-luna",
  anthropic: "claude-haiku-5-5",
  deepseek: "deepseek-flash",
};

/** Known model names verified in official provider docs (Dec 2026). */
export const KNOWN_MODEL_IDS = {
  geminiHeavy: "gemini-3.8-flash",
  geminiLight: "gemini-3.5-flash-lite",
  geminiImage: "gemini-3.1-flash-lite-image",
  claudeHaiku: "claude-haiku-5-5",
  gptLuna: "gpt-6-luna",
  deepseekFlash: "deepseek-flash",
} as const;

export function normalizeAiProvider(
  value: string | undefined | null
): AiProviderId | null {
  const raw = (value ?? "").trim().toLowerCase();
  if (!raw) return "google";
  return PROVIDER_ALIASES[raw] ?? null;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export type ResolvedAiFeature = {
  feature: AiFeature;
  definition: AiFeatureDefinition;
  enabled: boolean;
  providerEnvValue: string;
  provider: AiProviderId;
  providerValid: boolean;
  model: string;
  modelSource: "feature" | "default";
  apiKey: string;
  apiKeySource: "feature" | "provider" | "missing";
  rateLimit15m: number;
  monthlyCap: number;
};

export type PublicAiFeatureStatus = {
  feature: AiFeature;
  labelAr: string;
  envPrefix: string;
  enabled: boolean;
  provider: string;
  providerValid: boolean;
  model: string;
  hasApiKey: boolean;
  apiKeySource: "feature" | "provider" | "missing";
  apiKeyEnvHint: string;
  rateLimit15m: number;
  monthlyCap: number;
  prompts: AiPromptGuide[];
};

function defaultModelFor(
  provider: AiProviderId,
  tier: AiFeatureTier
): string {
  if (provider === "google") return DEFAULT_MODEL_BY_TIER[tier];
  return PROVIDER_FALLBACK_MODEL[provider];
}

export function resolveAiFeature(
  feature: AiFeature,
  env: NodeJS.ProcessEnv = process.env
): ResolvedAiFeature {
  const definition = AI_FEATURE_MAP[feature];
  if (!definition) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "ميزة الذكاء الاصطناعي غير معروفة.",
    });
  }
  const prefix = definition.envPrefix;
  const enabled = parseBooleanFlag(env[`${prefix}_ENABLED`]) === true;
  const providerEnvValue = (env[`${prefix}_PROVIDER`] ?? "").trim();
  const normalized = normalizeAiProvider(providerEnvValue);
  const provider = normalized ?? "google";
  const providerValid = normalized !== null;
  const modelFromEnv = (env[`${prefix}_MODEL`] ?? "").trim();
  const model = modelFromEnv || defaultModelFor(provider, definition.tier);
  const featureKey = (env[`${prefix}_API_KEY`] ?? "").trim();
  const providerKey = (
    env[AI_PROVIDER_API_KEY_ENV[provider]] ?? ""
  ).trim();
  const apiKey = featureKey || providerKey;
  const apiKeySource = featureKey
    ? "feature"
    : providerKey
      ? "provider"
      : "missing";

  return {
    feature,
    definition,
    enabled,
    providerEnvValue,
    provider,
    providerValid,
    model,
    modelSource: modelFromEnv ? "feature" : "default",
    apiKey,
    apiKeySource,
    rateLimit15m: positiveInt(
      env[`${prefix}_RATE_LIMIT`],
      definition.defaultRateLimit15m
    ),
    monthlyCap: positiveInt(env[`${prefix}_MONTHLY_CAP`], definition.defaultMonthlyCap),
  };
}

export function getAiFeatureStatus(
  feature: AiFeature,
  env: NodeJS.ProcessEnv = process.env
): PublicAiFeatureStatus {
  const resolved = resolveAiFeature(feature, env);
  return {
    feature,
    labelAr: resolved.definition.labelAr,
    envPrefix: resolved.definition.envPrefix,
    enabled: resolved.enabled,
    provider: resolved.providerValid
      ? resolved.provider
      : resolved.providerEnvValue || "invalid",
    providerValid: resolved.providerValid,
    model: resolved.model,
    hasApiKey: resolved.apiKeySource !== "missing",
    apiKeySource: resolved.apiKeySource,
    apiKeyEnvHint: AI_PROVIDER_API_KEY_ENV[resolved.provider],
    rateLimit15m: resolved.rateLimit15m,
    monthlyCap: resolved.monthlyCap,
    prompts: resolved.definition.prompts,
  };
}

export function assertAiFeatureReady(
  feature: AiFeature,
  env: NodeJS.ProcessEnv = process.env
): ResolvedAiFeature {
  const resolved = resolveAiFeature(feature, env);
  if (!resolved.enabled) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `ميزة الذكاء الاصطناعي «${resolved.definition.labelAr}» غير مفعّلة على الخادم.`,
    });
  }
  if (!resolved.providerValid) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `مزود الذكاء الاصطناعي لميزة «${resolved.definition.labelAr}» غير مدعوم.`,
    });
  }
  if (!resolved.apiKey) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `مفتاح مزود الذكاء الاصطناعي لميزة «${resolved.definition.labelAr}» غير مضبوط على الخادم (${AI_PROVIDER_API_KEY_ENV[resolved.provider]} أو ${resolved.definition.envPrefix}_API_KEY).`,
    });
  }
  return resolved;
}
