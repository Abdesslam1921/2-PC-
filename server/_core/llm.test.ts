import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { invokeLLM } from "./llm";
import { resetRateLimits } from "./rateLimit";

const originalFetch = globalThis.fetch;

function setupEnv(extra: Record<string, string> = {}) {
  vi.stubEnv("AI_FEATURES_ENABLED", "true");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("DEEPSEEK_API_KEY", "");
  vi.stubEnv(
    "AI_USAGE_FILE",
    path.join(fs.mkdtempSync(path.join(os.tmpdir(), "abdou-llm-")), "usage.json")
  );
  for (const [key, value] of Object.entries(extra)) vi.stubEnv(key, value);
}

describe("invokeLLM provider routing", () => {
  beforeEach(() => {
    resetRateLimits();
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    resetRateLimits();
  });

  it("routes a feature to its configured provider/model/key and returns normalized output", async () => {
    setupEnv({
      LANDING_AI_ENABLED: "true",
      LANDING_AI_PROVIDER: "google",
      GEMINI_API_KEY: "gemini-test-key",
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          { content: { parts: [{ text: "نص" }] }, finishReason: "STOP" },
        ],
        usageMetadata: {
          promptTokenCount: 4,
          candidatesTokenCount: 2,
          totalTokenCount: 6,
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await invokeLLM({
      feature: "landing_ai",
      messages: [{ role: "user", content: "مرحبا" }],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
    );
    expect(url).not.toContain("forge.manus.im");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "gemini-test-key"
    );
    expect(result.model).toBe("gemini-3.8-flash");
    expect(result.choices[0].message.content).toBe("نص");
    expect(result.usage?.total_tokens).toBe(6);
  });

  it("blocks a feature that is not enabled even when the master switch is on", async () => {
    setupEnv({ GEMINI_API_KEY: "gemini-test-key" });
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    await expect(
      invokeLLM({
        feature: "chat_buyer",
        messages: [{ role: "user", content: "مرحبا" }],
      })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("blocks with a clear error (no network) when the provider key is missing", async () => {
    setupEnv({ CHAT_BUYER_ENABLED: "true" });
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    await expect(
      invokeLLM({
        feature: "chat_buyer",
        messages: [{ role: "user", content: "مرحبا" }],
      })
    ).rejects.toThrow(/GEMINI_API_KEY/);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("switches to a second provider via env without code changes", async () => {
    setupEnv({
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "anthropic-test-key",
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [{ type: "text", text: "رد كلود" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 3, output_tokens: 2 },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await invokeLLM({
      feature: "chat_buyer",
      scopeKey: "1.2.3.4",
      messages: [{ role: "user", content: "سلام" }],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(
      "anthropic-test-key"
    );
    expect(JSON.parse(String(init.body)).model).toBe("claude-haiku-5-5");
    expect(result.choices[0].message.content).toBe("رد كلود");
  });

  it("enforces the monthly cap before calling the provider", async () => {
    setupEnv({
      CHAT_BUYER_ENABLED: "true",
      CHAT_BUYER_MONTHLY_CAP: "1",
      CHAT_BUYER_RATE_LIMIT: "50",
      GEMINI_API_KEY: "gemini-test-key",
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "ok" }] } }],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await invokeLLM({
      feature: "chat_buyer",
      scopeKey: "ip-1",
      messages: [{ role: "user", content: "1" }],
    });
    await expect(
      invokeLLM({
        feature: "chat_buyer",
        scopeKey: "ip-2",
        messages: [{ role: "user", content: "2" }],
      })
    ).rejects.toThrow(/السقف الشهري/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
