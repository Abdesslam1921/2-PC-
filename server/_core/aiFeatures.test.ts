import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_DISABLED_MESSAGE,
  assertAiEnabled,
  isAiEnabled,
} from "./aiFeatures";
import { invokeLLM } from "./llm";

afterEach(() => vi.unstubAllEnvs());

describe("AI kill switch", () => {
  it("is fail-closed unless explicitly enabled", () => {
    expect(isAiEnabled({})).toBe(false);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "" })).toBe(false);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "false" })).toBe(false);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "0" })).toBe(false);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "maybe" })).toBe(false);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "true" })).toBe(true);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "1" })).toBe(true);
    expect(isAiEnabled({ AI_FEATURES_ENABLED: "ON" })).toBe(true);
  });

  it("throws PRECONDITION_FAILED with an Arabic message when disabled", () => {
    vi.stubEnv("AI_FEATURES_ENABLED", "false");
    expect(() => assertAiEnabled()).toThrowError(AI_DISABLED_MESSAGE);
    try {
      assertAiEnabled();
    } catch (error) {
      expect(error).toMatchObject({ code: "PRECONDITION_FAILED" });
    }
    vi.stubEnv("AI_FEATURES_ENABLED", "true");
    expect(() => assertAiEnabled()).not.toThrow();
  });

  it("blocks invokeLLM before any network request when disabled", async () => {
    vi.stubEnv("AI_FEATURES_ENABLED", "false");
    const fetchSpy = vi.fn();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    try {
      await expect(
        invokeLLM({ messages: [{ role: "user", content: "hi" }] })
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
