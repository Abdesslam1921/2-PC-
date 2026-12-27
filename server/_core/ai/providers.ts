import fs from "node:fs/promises";
import path from "node:path";
import {
  resolveWithinStorageRoot,
  sanitizeStorageKey,
} from "../storagePaths";
import type { AiProviderId } from "./features";

export type AiContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: string } }
  | { type: "image_bytes"; b64Json: string; mimeType?: string };

export type AiChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | AiContentPart[];
};

export type AiChatRequest = {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  messages: AiChatMessage[];
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
  jsonSchema?: Record<string, unknown>;
  jsonSchemaName?: string;
};

export type AiChatUsage = {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
};

export type AiChatResult = {
  id: string;
  model: string;
  text: string;
  finishReason: string | null;
  usage?: AiChatUsage;
};

export type AiImageReference = {
  url?: string;
  b64Json?: string;
  mimeType?: string;
};

export type AiImageResult = {
  b64Json: string;
  mimeType: string;
};

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const MAX_RETRIES = 4;
const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 15_000;
const REQUEST_TIMEOUT_MS = 120_000;

function sleep(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms));
}

export function redactSecret(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join("[REDACTED]");
}

async function fetchWithRetry(
  url: string,
  init: RequestInit
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt === MAX_RETRIES) {
        return response;
      }
      try {
        await response.body?.cancel();
      } catch {
        // ignore
      }
      const retryAfterSeconds = Number(response.headers.get("retry-after"));
      const retryAfterMs =
        Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
          ? retryAfterSeconds * 1000
          : 0;
      await sleep(
        Math.min(
          Math.max(RETRY_BASE_DELAY_MS * 2 ** attempt, retryAfterMs),
          RETRY_MAX_DELAY_MS
        )
      );
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) throw error;
      await sleep(
        Math.min(RETRY_BASE_DELAY_MS * 2 ** attempt, RETRY_MAX_DELAY_MS)
      );
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("AI provider request failed after retries");
}

async function providerError(response: Response, apiKey: string): Promise<Error> {
  const detail = await response.text().catch(() => "");
  const safeDetail = redactSecret(detail, apiKey).slice(0, 600);
  return new Error(
    `AI provider request failed (${response.status} ${response.statusText})${safeDetail ? `: ${safeDetail}` : ""}`
  );
}

function mimeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".webp") return "image/webp";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".avif") return "image/avif";
  if (ext === ".gif") return "image/gif";
  return "image/png";
}

function parseDataUrl(url: string): { mimeType: string; b64Json: string } | null {
  const match = /^data:([^;,]+);base64,(.+)$/i.exec(url);
  if (!match) return null;
  return { mimeType: match[1], b64Json: match[2] };
}

async function readLocalStorageUrl(rawUrl: string): Promise<Buffer | null> {
  let key: string | null = null;
  if (rawUrl.startsWith("/manus-storage/")) {
    key = sanitizeStorageKey(rawUrl.slice("/manus-storage/".length));
  } else if (rawUrl.startsWith("/api/media?")) {
    const parsed = new URL(rawUrl, "http://local.invalid");
    key = sanitizeStorageKey(parsed.searchParams.get("key"));
  }
  if (!key) return null;
  // Match the legacy /manus-storage lookup: old product keys were stored under
  // products/1/... while the file on disk may live under products/... .
  const candidateKeys = Array.from(
    new Set([key, key.replace("/1/", "/"), key.replace("products/1/", "products/")])
  );
  for (const candidate of candidateKeys) {
    const filePath = resolveWithinStorageRoot(candidate);
    if (!filePath) continue;
    try {
      return await fs.readFile(filePath);
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/**
 * Converts a message image reference into base64 bytes usable with providers
 * that need inline data. Supports data URLs, local `/manus-storage/*` and
 * signed `/api/media?key=...` URLs (read from file_storage server-side), and
 * remote HTTP(S) URLs (fetched server-side). Never returns local file paths.
 */
export async function loadImageReference(
  ref: AiImageReference
): Promise<{ mimeType: string; b64Json: string }> {
  if (ref.b64Json) {
    return {
      mimeType: ref.mimeType || "image/png",
      b64Json: ref.b64Json,
    };
  }
  const url = (ref.url ?? "").trim();
  if (!url) throw new Error("مرجع الصورة فارغ.");
  const dataUrl = parseDataUrl(url);
  if (dataUrl) return dataUrl;
  if (url.startsWith("/manus-storage/") || url.startsWith("/api/media?")) {
    const buffer = await readLocalStorageUrl(url);
    if (!buffer) throw new Error("تعذر قراءة مرجع الصورة من التخزين المحلي.");
    const key = url.startsWith("/api/media?")
      ? new URL(url, "http://local.invalid").searchParams.get("key") || ""
      : decodeURIComponent(url.split("?")[0]);
    return {
      mimeType: ref.mimeType || mimeFromPath(key),
      b64Json: buffer.toString("base64"),
    };
  }
  if (/^https?:\/\//i.test(url)) {
    const response = await fetchWithRetry(url, { method: "GET" });
    if (!response.ok) {
      throw new Error(`تعذر جلب مرجع الصورة (${response.status}).`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim();
    return {
      mimeType: ref.mimeType || contentType || mimeFromPath(new URL(url).pathname),
      b64Json: buffer.toString("base64"),
    };
  }
  throw new Error("رابط مرجع الصورة غير مدعوم.");
}

function partImageRef(part: AiContentPart): AiImageReference | null {
  if (part.type === "image_url") {
    return { url: part.image_url.url };
  }
  if (part.type === "image_bytes") {
    return { b64Json: part.b64Json, mimeType: part.mimeType };
  }
  return null;
}

function openAiBaseUrl(provider: "openai" | "deepseek"): string {
  if (provider === "deepseek") {
    return (process.env.DEEPSEEK_API_BASE_URL ?? "").trim().replace(/\/+$/, "") ||
      "https://api.deepseek.com";
  }
  return (process.env.OPENAI_API_BASE_URL ?? "").trim().replace(/\/+$/, "") ||
    "https://api.openai.com/v1";
}

function geminiBaseUrl(): string {
  return (process.env.GEMINI_API_BASE_URL ?? "").trim().replace(/\/+$/, "") ||
    "https://generativelanguage.googleapis.com";
}

function anthropicBaseUrl(): string {
  return (process.env.ANTHROPIC_API_BASE_URL ?? "").trim().replace(/\/+$/, "") ||
    "https://api.anthropic.com";
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

async function toGeminiContents(messages: AiChatMessage[]): Promise<{
  systemText: string;
  contents: Array<{ role: "user" | "model"; parts: GeminiPart[] }>;
}> {
  const systemParts: string[] = [];
  const contents: Array<{ role: "user" | "model"; parts: GeminiPart[] }> = [];
  for (const message of messages) {
    if (message.role === "system") {
      const text =
        typeof message.content === "string"
          ? message.content
          : message.content
              .filter((part): part is { type: "text"; text: string } => part.type === "text")
              .map(part => part.text)
              .join("\n");
      if (text.trim()) systemParts.push(text);
      continue;
    }
    const parts: GeminiPart[] = [];
    if (typeof message.content === "string") {
      if (message.content.length > 0) parts.push({ text: message.content });
    } else {
      for (const part of message.content) {
        if (part.type === "text") {
          if (part.text.length > 0) parts.push({ text: part.text });
          continue;
        }
        const imageRef = partImageRef(part);
        if (!imageRef) continue;
        const image = await loadImageReference(imageRef);
        parts.push({
          inlineData: { mimeType: image.mimeType, data: image.b64Json },
        });
      }
    }
    if (parts.length === 0) continue;
    contents.push({
      role: message.role === "assistant" ? "model" : "user",
      parts,
    });
  }
  return { systemText: systemParts.join("\n\n"), contents };
}

async function callGeminiChat(req: AiChatRequest): Promise<AiChatResult> {
  const { systemText, contents } = await toGeminiContents(req.messages);
  const generationConfig: Record<string, unknown> = {};
  if (typeof req.maxTokens === "number") {
    generationConfig.maxOutputTokens = req.maxTokens;
  }
  if (typeof req.temperature === "number") {
    generationConfig.temperature = req.temperature;
  }
  if (req.jsonSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseJsonSchema = req.jsonSchema;
  } else if (req.jsonMode) {
    generationConfig.responseMimeType = "application/json";
  }

  const url = `${geminiBaseUrl()}/v1beta/models/${encodeURIComponent(req.model)}:generateContent`;
  const response = await fetchWithRetry(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": req.apiKey,
    },
    body: JSON.stringify({
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents,
      ...(Object.keys(generationConfig).length > 0 ? { generationConfig } : {}),
    }),
  });
  if (!response.ok) throw await providerError(response, req.apiKey);

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
    promptFeedback?: { blockReason?: string };
  };
  const candidate = data.candidates?.[0];
  if (!candidate) {
    const reason = data.promptFeedback?.blockReason;
    throw new Error(
      reason
        ? `AI provider blocked the request (${reason}).`
        : "AI provider returned no candidates."
    );
  }
  const text = (candidate.content?.parts ?? [])
    .map(part => (typeof part.text === "string" ? part.text : ""))
    .join("");
  return {
    id: `gemini-${Date.now().toString(36)}`,
    model: req.model,
    text,
    finishReason: candidate.finishReason ?? null,
    usage: data.usageMetadata
      ? {
          prompt_tokens: Number(data.usageMetadata.promptTokenCount ?? 0),
          completion_tokens: Number(data.usageMetadata.candidatesTokenCount ?? 0),
          total_tokens: Number(data.usageMetadata.totalTokenCount ?? 0),
        }
      : undefined,
  };
}

async function toOpenAiMessages(
  req: AiChatRequest
): Promise<{ messages: Array<Record<string, unknown>> }> {
  const messages: Array<Record<string, unknown>> = [];
  for (const message of req.messages) {
    if (typeof message.content === "string") {
      messages.push({ role: message.role, content: message.content });
      continue;
    }
    const parts: Array<Record<string, unknown>> = [];
    for (const part of message.content) {
      if (part.type === "text") {
        parts.push({ type: "text", text: part.text });
      } else {
        const imageRef = partImageRef(part);
        if (!imageRef) continue;
        const image = await loadImageReference(imageRef);
        parts.push({
          type: "image_url",
          image_url: { url: `data:${image.mimeType};base64,${image.b64Json}` },
        });
      }
    }
    messages.push({ role: message.role, content: parts });
  }
  return { messages };
}

async function callOpenAiCompatibleChat(
  provider: "openai" | "deepseek",
  req: AiChatRequest
): Promise<AiChatResult> {
  const { messages } = await toOpenAiMessages(req);
  const body: Record<string, unknown> = {
    model: req.model,
    messages,
  };
  if (typeof req.maxTokens === "number") {
    if (provider === "openai") body.max_completion_tokens = req.maxTokens;
    else body.max_tokens = req.maxTokens;
  }
  if (typeof req.temperature === "number") body.temperature = req.temperature;
  if (req.jsonSchema && provider === "openai") {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: req.jsonSchemaName ?? "response",
        schema: req.jsonSchema,
        strict: true,
      },
    };
  } else if (req.jsonSchema || req.jsonMode) {
    body.response_format = { type: "json_object" };
  }
  if (provider === "openai" && req.jsonSchema) {
    // OpenAI structured outputs require additionalProperties:false at every
    // object level; our schemas already set it.
  }

  const url = `${openAiBaseUrl(provider)}/chat/completions`;
  const response = await fetchWithRetry(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${req.apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await providerError(response, req.apiKey);

  const data = (await response.json()) as {
    id?: string;
    model?: string;
    choices?: Array<{
      message?: { content?: string | null };
      finish_reason?: string | null;
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };
  const choice = data.choices?.[0];
  return {
    id: data.id ?? `${provider}-${Date.now().toString(36)}`,
    model: data.model ?? req.model,
    text: typeof choice?.message?.content === "string" ? choice.message.content : "",
    finishReason: choice?.finish_reason ?? null,
    usage: data.usage
      ? {
          prompt_tokens: Number(data.usage.prompt_tokens ?? 0),
          completion_tokens: Number(data.usage.completion_tokens ?? 0),
          total_tokens: Number(data.usage.total_tokens ?? 0),
        }
      : undefined,
  };
}

async function toAnthropicMessages(req: AiChatRequest): Promise<{
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: Array<Record<string, unknown>> }>;
}> {
  const systemParts: string[] = [];
  const messages: Array<{
    role: "user" | "assistant";
    content: Array<Record<string, unknown>>;
  }> = [];
  for (const message of req.messages) {
    if (message.role === "system") {
      const text =
        typeof message.content === "string"
          ? message.content
          : message.content
              .filter((part): part is { type: "text"; text: string } => part.type === "text")
              .map(part => part.text)
              .join("\n");
      if (text.trim()) systemParts.push(text);
      continue;
    }
    const blocks: Array<Record<string, unknown>> = [];
    if (typeof message.content === "string") {
      if (message.content.length > 0) blocks.push({ type: "text", text: message.content });
    } else {
      for (const part of message.content) {
        if (part.type === "text") {
          if (part.text.length > 0) blocks.push({ type: "text", text: part.text });
          continue;
        }
        const imageRef = partImageRef(part);
        if (!imageRef) continue;
        const image = await loadImageReference(imageRef);
        blocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: image.mimeType,
            data: image.b64Json,
          },
        });
      }
    }
    if (blocks.length === 0) continue;
    const role = message.role === "assistant" ? "assistant" : "user";
    const previous = messages[messages.length - 1];
    if (previous && previous.role === role) {
      previous.content.push(...blocks);
    } else {
      messages.push({ role, content: blocks });
    }
  }
  let system = systemParts.join("\n\n");
  if (req.jsonSchema) {
    system +=
      "\n\nأعد JSON صالحًا فقط يطابق مخطط JSON التالي (بدون أي نص إضافي):\n" +
      JSON.stringify(req.jsonSchema);
  } else if (req.jsonMode) {
    system += "\n\nأعد JSON صالحًا فقط بدون أي نص إضافي.";
  }
  return { system, messages };
}

async function callAnthropicChat(req: AiChatRequest): Promise<AiChatResult> {
  const { system, messages } = await toAnthropicMessages(req);
  const body: Record<string, unknown> = {
    model: req.model,
    max_tokens: req.maxTokens ?? 4096,
    messages,
  };
  if (system) body.system = system;
  if (typeof req.temperature === "number") body.temperature = req.temperature;

  const url = `${anthropicBaseUrl()}/v1/messages`;
  const response = await fetchWithRetry(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": req.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await providerError(response, req.apiKey);

  const data = (await response.json()) as {
    id?: string;
    model?: string;
    content?: Array<{ type?: string; text?: string }>;
    stop_reason?: string | null;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  const text = (data.content ?? [])
    .filter(block => block.type === "text" && typeof block.text === "string")
    .map(block => block.text)
    .join("");
  const inputTokens = Number(data.usage?.input_tokens ?? 0);
  const outputTokens = Number(data.usage?.output_tokens ?? 0);
  return {
    id: data.id ?? `anthropic-${Date.now().toString(36)}`,
    model: data.model ?? req.model,
    text,
    finishReason: data.stop_reason ?? null,
    usage: data.usage
      ? {
          prompt_tokens: inputTokens,
          completion_tokens: outputTokens,
          total_tokens: inputTokens + outputTokens,
        }
      : undefined,
  };
}

export async function callAiChat(req: AiChatRequest): Promise<AiChatResult> {
  switch (req.provider) {
    case "google":
      return callGeminiChat(req);
    case "openai":
    case "deepseek":
      return callOpenAiCompatibleChat(req.provider, req);
    case "anthropic":
      return callAnthropicChat(req);
    default:
      throw new Error("مزود الذكاء الاصطناعي غير مدعوم.");
  }
}

export type AiImageRequest = {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  prompt: string;
  referenceImages?: AiImageReference[];
};

/**
 * Generates an image and returns raw base64 bytes. Only Google's Gemini image
 * models are supported for direct image generation right now; the function
 * accepts provider so a second image provider can be added without touching
 * callers.
 */
export async function callAiImage(req: AiImageRequest): Promise<AiImageResult> {
  if (req.provider !== "google") {
    throw new Error(
      "توليد الصور المباشر مدعوم حاليًا عبر Google Gemini فقط. اضبط LANDING_IMAGE_PROVIDER=google."
    );
  }
  const parts: GeminiPart[] = [{ text: req.prompt }];
  for (const reference of req.referenceImages ?? []) {
    const image = await loadImageReference(reference);
    parts.push({
      inlineData: { mimeType: image.mimeType, data: image.b64Json },
    });
  }
  const url = `${geminiBaseUrl()}/v1beta/models/${encodeURIComponent(req.model)}:generateContent`;
  const response = await fetchWithRetry(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": req.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
  });
  if (!response.ok) throw await providerError(response, req.apiKey);

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType?: string; data?: string };
          inline_data?: { mime_type?: string; data?: string };
          text?: string;
        }>;
      };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };
  const partsOut = data.candidates?.[0]?.content?.parts ?? [];
  for (const part of partsOut) {
    const inlineData = part.inlineData;
    const inlineSnake = part.inline_data;
    if (inlineData?.data) {
      return {
        b64Json: inlineData.data,
        mimeType: inlineData.mimeType || "image/png",
      };
    }
    if (inlineSnake?.data) {
      return {
        b64Json: inlineSnake.data,
        mimeType: inlineSnake.mime_type || "image/png",
      };
    }
  }
  const reason = data.promptFeedback?.blockReason;
  throw new Error(
    reason
      ? `AI image provider blocked the request (${reason}).`
      : "لم يُرجع مزود الصور أي صورة."
  );
}
