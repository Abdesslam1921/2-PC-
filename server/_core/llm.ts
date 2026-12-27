import { assertAiEnabled } from "./aiFeatures";
import { assertAiFeatureReady, type AiFeature } from "./ai/features";
import {
  assertAiFeatureQuota,
  recordAiFeatureUsage,
} from "./ai/limits";
import {
  callAiChat,
  type AiChatMessage,
  type AiContentPart,
} from "./ai/providers";

export type Role = "system" | "user" | "assistant" | "tool" | "function";

export type TextContent = {
  type: "text";
  text: string;
};

export type ImageContent = {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
};

export type FileContent = {
  type: "file_url";
  file_url: {
    url: string;
    mime_type?:
      | "audio/mpeg"
      | "audio/wav"
      | "application/pdf"
      | "audio/mp4"
      | "video/mp4";
  };
};

export type MessageContent = string | TextContent | ImageContent | FileContent;

export type Message = {
  role: Role;
  content: MessageContent | MessageContent[];
  name?: string;
  tool_call_id?: string;
};

export type Tool = {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
};

export type ToolChoicePrimitive = "none" | "auto" | "required";
export type ToolChoiceByName = { name: string };
export type ToolChoiceExplicit = {
  type: "function";
  function: {
    name: string;
  };
};

export type ToolChoice =
  | ToolChoicePrimitive
  | ToolChoiceByName
  | ToolChoiceExplicit;

export type InvokeParams = {
  messages: Message[];
  tools?: Tool[];
  toolChoice?: ToolChoice;
  tool_choice?: ToolChoice;
  maxTokens?: number;
  max_tokens?: number;
  outputSchema?: OutputSchema;
  output_schema?: OutputSchema;
  responseFormat?: ResponseFormat;
  response_format?: ResponseFormat;
  model?: string;
  thinking?: Record<string, unknown>;
  reasoning?: Record<string, unknown>;
  /** Which AI feature owns this call (provider/model/key/limits). */
  feature?: AiFeature;
  /** Optional rate-limit scope (e.g. client IP for the public buyer chat). */
  scopeKey?: string;
};

export type ToolCall = {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
};

export type InvokeResult = {
  id: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: Role;
      content: string | Array<TextContent | ImageContent | FileContent>;
      tool_calls?: ToolCall[];
    };
    finish_reason: string | null;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
};

export type JsonSchema = {
  name: string;
  schema: Record<string, unknown>;
  strict?: boolean;
};

export type OutputSchema = JsonSchema;

export type ResponseFormat =
  | { type: "text" }
  | { type: "json_object" }
  | { type: "json_schema"; json_schema: JsonSchema };

const ensureArray = (
  value: MessageContent | MessageContent[]
): MessageContent[] => (Array.isArray(value) ? value : [value]);

function toProviderContentPart(
  part: MessageContent
): AiContentPart | null {
  if (typeof part === "string") return { type: "text", text: part };
  if (part.type === "text") return { type: "text", text: part.text };
  if (part.type === "image_url") {
    return {
      type: "image_url",
      image_url: { url: part.image_url.url, detail: part.image_url.detail },
    };
  }
  if (part.type === "file_url") {
    return {
      type: "text",
      text: `[ملف مرفق: ${part.file_url.mime_type ?? "ملف"}]`,
    };
  }
  return null;
}

function toProviderMessages(messages: Message[]): AiChatMessage[] {
  const result: AiChatMessage[] = [];
  for (const message of messages) {
    const role =
      message.role === "system"
        ? "system"
        : message.role === "assistant"
          ? "assistant"
          : "user";
    const rawParts = ensureArray(message.content);
    if (role === "system") {
      const text = rawParts
        .map(part =>
          typeof part === "string"
            ? part
            : part.type === "text"
              ? part.text
              : ""
        )
        .join("\n");
      result.push({ role: "system", content: text });
      continue;
    }
    const parts = rawParts
      .map(toProviderContentPart)
      .filter((part): part is AiContentPart => part !== null);
    if (parts.length === 1 && parts[0].type === "text") {
      result.push({ role, content: parts[0].text });
    } else {
      result.push({ role, content: parts });
    }
  }
  return result;
}

function resolveJsonRequest(params: InvokeParams): {
  jsonMode: boolean;
  jsonSchema?: Record<string, unknown>;
  jsonSchemaName?: string;
} {
  const explicit = params.responseFormat || params.response_format;
  if (explicit) {
    if (explicit.type === "json_schema") {
      if (!explicit.json_schema?.schema) {
        throw new Error(
          "responseFormat json_schema requires a defined schema object"
        );
      }
      return {
        jsonMode: false,
        jsonSchema: explicit.json_schema.schema,
        jsonSchemaName: explicit.json_schema.name,
      };
    }
    return { jsonMode: explicit.type === "json_object" };
  }
  const schema = params.outputSchema || params.output_schema;
  if (!schema) return { jsonMode: false };
  if (!schema.name || !schema.schema) {
    throw new Error("outputSchema requires both name and schema");
  }
  return {
    jsonMode: false,
    jsonSchema: schema.schema,
    jsonSchemaName: schema.name,
  };
}

export async function invokeLLM(
  params: InvokeParams
): Promise<InvokeResult> {
  assertAiEnabled();
  const feature: AiFeature = params.feature ?? "chat_owner";
  const resolved = assertAiFeatureReady(feature);
  assertAiFeatureQuota(feature, { scopeKey: params.scopeKey });

  const maxTokens = params.max_tokens ?? params.maxTokens;
  const jsonRequest = resolveJsonRequest(params);
  const result = await callAiChat({
    provider: resolved.provider,
    apiKey: resolved.apiKey,
    model: resolved.model,
    messages: toProviderMessages(params.messages),
    maxTokens,
    jsonMode: jsonRequest.jsonMode,
    jsonSchema: jsonRequest.jsonSchema,
    jsonSchemaName: jsonRequest.jsonSchemaName,
  });
  recordAiFeatureUsage(feature);

  return {
    id: result.id,
    created: Math.floor(Date.now() / 1000),
    model: result.model || resolved.model,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: result.text,
        },
        finish_reason: result.finishReason,
      },
    ],
    usage: result.usage,
  };
}

export type ModelInfo = {
  id: string;
  object: string;
  created: number;
  owned_by: string;
};

export type ModelsResponse = {
  object: string;
  data: ModelInfo[];
};

export async function listLLMModels(): Promise<ModelsResponse> {
  assertAiEnabled();
  const resolved = assertAiFeatureReady("chat_owner");
  return {
    object: "list",
    data: [
      {
        id: resolved.model,
        object: "model",
        created: 0,
        owned_by: resolved.provider,
      },
    ],
  };
}
