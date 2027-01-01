import {
  LANDING_ANGLE_OPTIONS,
  LANDING_FRAMEWORK_OPTIONS,
} from "@/lib/landingLabels";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

export function frameworkName(t: Translate, value: string | null | undefined) {
  if (!value) return "";
  if (value === "AIDA" || value === "PAS" || value === "BAB") {
    return t(`funnels.framework.${value}.name`);
  }
  return value;
}

export function frameworkTagline(
  t: Translate,
  value: string | null | undefined
) {
  if (!value) return "";
  if (value === "AIDA" || value === "PAS" || value === "BAB") {
    return t(`funnels.framework.${value}.tagline`);
  }
  return value;
}

export const FRAMEWORK_VALUES = LANDING_FRAMEWORK_OPTIONS.map(
  option => option.value
);

export const ANGLE_VALUES = LANDING_ANGLE_OPTIONS.map(option => option.value);

export function angleLabel(t: Translate, value: string | null | undefined) {
  if (!value) return null;
  if ((ANGLE_VALUES as string[]).includes(value)) {
    return t(`funnels.angle.${value}.label`);
  }
  return value;
}

export function angleDescription(
  t: Translate,
  value: string | null | undefined
) {
  if (!value) return "";
  if ((ANGLE_VALUES as string[]).includes(value)) {
    return t(`funnels.angle.${value}.desc`);
  }
  return "";
}

export function pageLengthLabel(
  t: Translate,
  value: "short" | "medium" | "long"
) {
  return t(`funnels.length.${value}.label`);
}

export function stageLabel(
  t: Translate,
  section: { frameworkStage?: string | null; aidaStage?: string | null }
) {
  const stage = section.frameworkStage ?? section.aidaStage ?? "";
  const known = [
    "attention",
    "interest",
    "desire",
    "action",
    "problem",
    "agitate",
    "solution",
    "before",
    "after",
    "bridge",
  ];
  return known.includes(stage) ? t(`lp.stage.${stage}`) : stage.toUpperCase();
}

export function pageLengthCopy(
  t: Translate,
  value: "short" | "medium" | "long"
) {
  return t(`funnels.length.${value}.copy`);
}
