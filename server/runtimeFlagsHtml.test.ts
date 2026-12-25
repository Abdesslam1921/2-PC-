import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_FEATURES_META_NAME,
  injectAiFeaturesMeta,
} from "./runtimeFlagsHtml";

afterEach(() => vi.unstubAllEnvs());

describe("runtime flags HTML injection", () => {
  it("injects disabled by default and enabled only when flag is true", () => {
    const html = "<html><head><title>x</title></head><body></body></html>";
    expect(injectAiFeaturesMeta(html, {})).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="disabled">`
    );
    expect(
      injectAiFeaturesMeta(html, { AI_FEATURES_ENABLED: "true" })
    ).toContain(
      `<meta name="${AI_FEATURES_META_NAME}" content="enabled">`
    );
  });

  it("replaces any existing tag instead of duplicating it", () => {
    const initial = injectAiFeaturesMeta(
      "<head></head>",
      { AI_FEATURES_ENABLED: "true" }
    );
    const replaced = injectAiFeaturesMeta(initial, {});
    expect(replaced.match(/app-ai-features/g)).toHaveLength(1);
    expect(replaced).toContain('content="disabled"');
    expect(replaced).not.toContain('content="enabled"');
  });
});
