import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  callAiChat,
  callAiImage,
  loadImageReference,
  redactSecret,
} from "./providers";

const originalFetch = globalThis.fetch;

describe("AI provider adapters (direct provider APIs)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("calls Google Gemini directly with header key and JSON schema", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: { parts: [{ text: "{\"ok\":true}" }] },
            finishReason: "STOP",
          },
        ],
        usageMetadata: {
          promptTokenCount: 12,
          candidatesTokenCount: 5,
          totalTokenCount: 17,
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await callAiChat({
      provider: "google",
      apiKey: "gemini-secret",
      model: "gemini-3.8-flash",
      messages: [
        { role: "system", content: "نظام" },
        { role: "user", content: "مرحبا" },
      ],
      maxTokens: 500,
      jsonSchema: { type: "object", properties: { ok: { type: "boolean" } } },
      jsonSchemaName: "test",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
    );
    expect(url).not.toContain("gemini-secret");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "gemini-secret"
    );
    const body = JSON.parse(String(init.body));
    expect(body.systemInstruction.parts[0].text).toBe("نظام");
    expect(body.contents[0]).toEqual({ role: "user", parts: [{ text: "مرحبا" }] });
    expect(body.generationConfig.maxOutputTokens).toBe(500);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema).toMatchObject({
      type: "object",
    });
    expect(result.text).toBe("{\"ok\":true}");
    expect(result.usage).toEqual({
      prompt_tokens: 12,
      completion_tokens: 5,
      total_tokens: 17,
    });
  });

  it("calls OpenAI-compatible (OpenAI) with max_completion_tokens and json_schema", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "chatcmpl-1",
        model: "gpt-6-luna",
        choices: [{ message: { content: "رد" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await callAiChat({
      provider: "openai",
      apiKey: "openai-secret",
      model: "gpt-6-luna",
      messages: [{ role: "user", content: "سؤال" }],
      maxTokens: 300,
      jsonSchema: { type: "object" },
      jsonSchemaName: "out",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe(
      "Bearer openai-secret"
    );
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("gpt-6-luna");
    expect(body.max_completion_tokens).toBe(300);
    expect(body.response_format).toMatchObject({
      type: "json_schema",
      json_schema: { name: "out", strict: true },
    });
    expect(result.text).toBe("رد");
  });

  it("calls DeepSeek OpenAI-compatible endpoint with json_object", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "{}" }, finish_reason: "stop" }],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await callAiChat({
      provider: "deepseek",
      apiKey: "deepseek-secret",
      model: "deepseek-flash",
      messages: [{ role: "user", content: "سؤال" }],
      maxTokens: 200,
      jsonSchema: { type: "object" },
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    const body = JSON.parse(String(init.body));
    expect(body.max_tokens).toBe(200);
    expect(body.response_format).toEqual({ type: "json_object" });
  });

  it("calls Anthropic Messages API and maps usage", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "msg_1",
        model: "claude-haiku-5-5",
        content: [{ type: "text", text: "مرحبا بيك" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 20, output_tokens: 8 },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await callAiChat({
      provider: "anthropic",
      apiKey: "anthropic-secret",
      model: "claude-haiku-5-5",
      messages: [
        { role: "system", content: "نظام" },
        { role: "user", content: "سلام" },
      ],
      maxTokens: 256,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(
      "anthropic-secret"
    );
    expect((init.headers as Record<string, string>)["anthropic-version"]).toBe(
      "2023-06-01"
    );
    const body = JSON.parse(String(init.body));
    expect(body.system).toBe("نظام");
    expect(body.max_tokens).toBe(256);
    expect(body.messages[0]).toEqual({
      role: "user",
      content: [{ type: "text", text: "سلام" }],
    });
    expect(result.text).toBe("مرحبا بيك");
    expect(result.usage).toEqual({
      prompt_tokens: 20,
      completion_tokens: 8,
      total_tokens: 28,
    });
  });

  it("redacts provider keys from error details", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
      text: async () => "bad key gemini-secret-123",
    }) as unknown as typeof fetch;
    await expect(
      callAiChat({
        provider: "google",
        apiKey: "gemini-secret-123",
        model: "gemini-3.5-flash-lite",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow(/\[REDACTED\]/);
    expect(redactSecret("abc secret abc", "secret")).toBe("abc [REDACTED] abc");
  });

  it("generates images through the Gemini image model and parses inline data", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } },
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await callAiImage({
      provider: "google",
      apiKey: "gemini-secret",
      model: "gemini-3.1-flash-lite-image",
      prompt: "scene",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/v1beta/models/gemini-3.1-flash-lite-image:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "gemini-secret"
    );
    expect(result).toEqual({ b64Json: "aGVsbG8=", mimeType: "image/jpeg" });
  });

  it("parses data URL image references without network access", async () => {
    const image = await loadImageReference({
      url: "data:image/png;base64,aGVsbG8=",
    });
    expect(image).toEqual({ mimeType: "image/png", b64Json: "aGVsbG8=" });
  });

  it("resolves legacy /manus-storage/products/1/ keys from file_storage/products/", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const key = "products/1/__ai-provider-test__.png";
    const legacyPath = path.join(process.cwd(), "file_storage", "products", "__ai-provider-test__.png");
    fs.mkdirSync(path.dirname(legacyPath), { recursive: true });
    fs.writeFileSync(legacyPath, Buffer.from("fake-image"));
    try {
      const image = await loadImageReference({ url: `/manus-storage/${key}` });
      expect(image.mimeType).toBe("image/png");
      expect(Buffer.from(image.b64Json, "base64").toString()).toBe("fake-image");
    } finally {
      fs.rmSync(legacyPath, { force: true });
    }
  });
});
