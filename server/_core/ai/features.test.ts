import { describe, expect, it } from "vitest";
import {
  AI_FEATURES,
  AI_PROVIDER_API_KEY_ENV,
  DEFAULT_MODEL_BY_TIER,
  KNOWN_MODEL_IDS,
  assertAiFeatureReady,
  getAiFeatureStatus,
  resolveAiFeature,
} from "./features";

describe("AI feature registry and provider resolution", () => {
  it("uses the verified default models per tier", () => {
    expect(DEFAULT_MODEL_BY_TIER.heavy).toBe("gemini-3.8-flash");
    expect(DEFAULT_MODEL_BY_TIER.light).toBe("gemini-3.5-flash-lite");
    expect(DEFAULT_MODEL_BY_TIER.image).toBe("gemini-3.1-flash-lite-image");

    expect(resolveAiFeature("landing_ai", {}).model).toBe("gemini-3.8-flash");
    expect(resolveAiFeature("media_buying", {}).model).toBe("gemini-3.8-flash");
    expect(resolveAiFeature("template_ai", {}).model).toBe("gemini-3.8-flash");
    expect(resolveAiFeature("chat_buyer", {}).model).toBe("gemini-3.5-flash-lite");
    expect(resolveAiFeature("shark_cod_ai", {}).model).toBe("gemini-3.5-flash-lite");
    expect(resolveAiFeature("ab_testing", {}).model).toBe("gemini-3.5-flash-lite");
    expect(resolveAiFeature("landing_image", {}).model).toBe(
      "gemini-3.1-flash-lite-image"
    );
  });

  it("is fail-closed per feature until <FEATURE>_ENABLED=true", () => {
    const disabled = resolveAiFeature("chat_buyer", {
      GEMINI_API_KEY: "k",
    });
    expect(disabled.enabled).toBe(false);
    expect(() => assertAiFeatureReady("chat_buyer", { GEMINI_API_KEY: "k" })).toThrow(
      /غير مفعّلة/
    );

    const enabled = resolveAiFeature("chat_buyer", {
      CHAT_BUYER_ENABLED: "true",
      GEMINI_API_KEY: "k",
    });
    expect(enabled.enabled).toBe(true);
    expect(enabled.apiKeySource).toBe("provider");
    expect(() =>
      assertAiFeatureReady("chat_buyer", {
        CHAT_BUYER_ENABLED: "true",
        GEMINI_API_KEY: "k",
      })
    ).not.toThrow();
  });

  it("supports swapping provider/model/key via env without code changes", () => {
    const resolved = resolveAiFeature("chat_buyer", {
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "provider-key",
    });
    expect(resolved.provider).toBe("anthropic");
    expect(resolved.model).toBe("claude-haiku-5-5");
    expect(resolved.apiKeySource).toBe("provider");

    const withFeatureKey = resolveAiFeature("chat_buyer", {
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_PROVIDER: "openai",
      CHAT_BUYER_MODEL: "gpt-6-luna",
      CHAT_BUYER_API_KEY: "feature-key",
      OPENAI_API_KEY: "provider-key",
    });
    expect(withFeatureKey.provider).toBe("openai");
    expect(withFeatureKey.model).toBe("gpt-6-luna");
    expect(withFeatureKey.apiKeySource).toBe("feature");
    expect(withFeatureKey.apiKey).toBe("feature-key");
  });

  it("rejects unknown providers and missing keys without exposing secrets", () => {
    expect(
      resolveAiFeature("chat_buyer", {
        CHAT_BUYER_ENABLED: "true",
        CHAT_BUYER_PROVIDER: "unknown-provider",
      }).providerValid
    ).toBe(false);
    expect(() =>
      assertAiFeatureReady("chat_buyer", {
        CHAT_BUYER_ENABLED: "true",
        CHAT_BUYER_PROVIDER: "unknown-provider",
        GEMINI_API_KEY: "secret-value",
      })
    ).toThrow(/غير مدعوم/);

    try {
      assertAiFeatureReady("chat_buyer", { CHAT_BUYER_ENABLED: "true" });
      throw new Error("expected failure");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain("GEMINI_API_KEY");
      expect(message).toContain("CHAT_BUYER_API_KEY");
      expect(message).not.toContain("secret-value");
    }
  });

  it("status output reports key presence without the key value", () => {
    const status = getAiFeatureStatus("landing_ai", {
      LANDING_AI_ENABLED: "true",
      GEMINI_API_KEY: "super-secret-gemini-key",
    });
    expect(status.hasApiKey).toBe(true);
    expect(status.apiKeySource).toBe("provider");
    expect(status.provider).toBe("google");
    expect(status.model).toBe(KNOWN_MODEL_IDS.geminiHeavy);
    expect(JSON.stringify(status)).not.toContain("super-secret-gemini-key");
  });

  it("keeps env prefixes and provider key envs unique", () => {
    const prefixes = AI_FEATURES.map(def => def.envPrefix);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(AI_PROVIDER_API_KEY_ENV.google).toBe("GEMINI_API_KEY");
    expect(Object.values(KNOWN_MODEL_IDS)).toEqual([
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite-image",
      "claude-haiku-5-5",
      "gpt-6-luna",
      "deepseek-flash",
    ]);
  });
});
