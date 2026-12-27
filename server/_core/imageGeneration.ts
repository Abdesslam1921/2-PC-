import { processAndStoreImage } from "../media/imageStore";
import { assertAiEnabled } from "./aiFeatures";
import { assertAiFeatureReady } from "./ai/features";
import {
  assertAiFeatureQuota,
  recordAiFeatureUsage,
} from "./ai/limits";
import { callAiImage } from "./ai/providers";

export type GenerateImageOptions = {
  prompt: string;
  /** Owning store: generated files are scoped under generated/<storeId>/. */
  storeId: number;
  originalImages?: Array<{
    url?: string;
    b64Json?: string;
    mimeType?: string;
  }>;
  /** Optional override; defaults to LANDING_IMAGE_MODEL (Google image model). */
  model?: string;
  /** Kept for backward compatibility; provider handles quality defaults. */
  quality?: string;
};

export type GenerateImageResponse = {
  url?: string;
};

export async function generateImage(
  options: GenerateImageOptions
): Promise<GenerateImageResponse> {
  assertAiEnabled();
  const resolved = assertAiFeatureReady("landing_image");
  assertAiFeatureQuota("landing_image", { scopeKey: "global" });

  if (!Number.isInteger(options.storeId) || options.storeId <= 0) {
    throw new Error("معرّف المتجر مطلوب لحفظ الصورة المولدة.");
  }

  const result = await callAiImage({
    provider: resolved.provider,
    apiKey: resolved.apiKey,
    model: options.model?.trim() || resolved.model,
    prompt: options.prompt,
    referenceImages: options.originalImages,
  });
  recordAiFeatureUsage("landing_image");

  const buffer = Buffer.from(result.b64Json, "base64");
  const stored = await processAndStoreImage(buffer, {
    prefix: `generated/${options.storeId}`,
    fileName: "generated",
  });
  return {
    url: stored.url,
  };
}

export type ImageModelInfo = {
  model?: string;
  id?: string;
};

export type ListImageModelsResponse = {
  models: ImageModelInfo[];
};

export async function listImageModels(): Promise<ListImageModelsResponse> {
  assertAiEnabled();
  const resolved = assertAiFeatureReady("landing_image");
  return { models: [{ model: resolved.model, id: resolved.model }] };
}
