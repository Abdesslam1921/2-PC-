import { TRPCError } from "@trpc/server";
import { parseBooleanFlag } from "./authPolicy";

export const AI_DISABLED_MESSAGE = "ميزات الذكاء الاصطناعي معطلة حاليًا.";

/**
 * Kill switch for every AI feature (UI + API). Fail-closed: AI stays off
 * unless AI_FEATURES_ENABLED is explicitly a truthy boolean.
 */
export function isAiEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return parseBooleanFlag(env.AI_FEATURES_ENABLED) === true;
}

export function assertAiEnabled(): void {
  if (!isAiEnabled()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: AI_DISABLED_MESSAGE,
    });
  }
}
