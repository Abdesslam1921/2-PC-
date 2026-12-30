import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_FEATURES_META_NAME,
  BUYER_CHAT_META_NAME,
  injectAiFeaturesMeta,
} from "./runtimeFlagsHtml";

afterEach(() => vi.unstubAllEnvs());

describe("runtime flags HTML injection", () => {
  it("injects disabled by default and separates app-ai-features from app-buyer-chat", () => {
    const html = "<html><head><title>x</title></head><body></body></html>";
    const off = injectAiFeaturesMeta(html, {});
    expect(off).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="disabled">`
    );
    expect(off).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="disabled">`
    );

    const aiOnly = injectAiFeaturesMeta(html, { AI_FEATURES_ENABLED: "true" });
    expect(aiOnly).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="enabled">`
    );
    expect(aiOnly).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="disabled">`
    );

    const missingKey = injectAiFeaturesMeta(html, {
      AI_FEATURES_ENABLED: "true",
      CHAT_BUYER_ENABLED: "true",
    });
    expect(missingKey).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="disabled">`
    );

    const buyerReady = injectAiFeaturesMeta(html, {
      AI_FEATURES_ENABLED: "true",
      CHAT_BUYER_ENABLED: "true",
      GEMINI_API_KEY: "test-key",
    });
    expect(buyerReady).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="enabled">`
    );
    expect(buyerReady).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="enabled">`
    );
    expect(buyerReady).not.toContain("test-key");

    const globalOff = injectAiFeaturesMeta(html, {
      AI_FEATURES_ENABLED: "false",
      CHAT_BUYER_ENABLED: "true",
      GEMINI_API_KEY: "test-key",
    });
    expect(globalOff).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="disabled">`
    );
    expect(globalOff).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="disabled">`
    );
  });

  it("replaces existing tags instead of duplicating them", () => {
    const initial = injectAiFeaturesMeta("<head></head>", {
      AI_FEATURES_ENABLED: "true",
      CHAT_BUYER_ENABLED: "true",
      GEMINI_API_KEY: "test-key",
    });
    const replaced = injectAiFeaturesMeta(initial, {});
    expect(replaced.match(/app-ai-features/g)).toHaveLength(1);
    expect(replaced.match(/app-buyer-chat/g)).toHaveLength(1);
    expect(replaced).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="disabled">`
    );
    expect(replaced).toContain(
      `<meta name="${BUYER_CHAT_META_NAME}" content="disabled">`
    );
    expect(replaced).not.toContain('content="enabled"');
  });
});
