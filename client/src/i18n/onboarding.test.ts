import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*["']([^"']+)["']\s*:/gm)].map(match => match[1]);
const ARABIC = /[\u0621-\u064A\u064B-\u065F]/;

describe("onboarding dictionary parity", () => {
  const ar = keys(read("client/src/i18n/dictionaries/onboarding.ar.ts"));
  const en = keys(read("client/src/i18n/dictionaries/onboarding.en.ts"));
  const fr = keys(read("client/src/i18n/dictionaries/onboarding.fr.ts"));

  it("has identical key sets across ar/en/fr", () => {
    expect(en).toEqual(ar);
    expect(fr).toEqual(ar);
  });

  it("covers steps, slug states, templates notice and plans", () => {
    for (const key of [
      "onb.eyebrow",
      "onb.title",
      "onb.steps.name",
      "onb.steps.contact",
      "onb.steps.template",
      "onb.steps.plan",
      "onb.slug.available",
      "onb.slug.taken",
      "onb.slug.invalid",
      "onb.phone.error",
      "onb.activity.error",
      "onb.step3.error",
      "onb.plans.notice",
      "onb.draftNote",
      "onb.step4.error",
      "onb.plan.free.name",
      "onb.plan.enterprise.name",
    ]) {
      expect(ar).toContain(key);
      expect(en).toContain(key);
      expect(fr).toContain(key);
    }
  });

  it("has no hardcoded Arabic UI text in Onboarding.tsx or its preview component", () => {
    for (const path of [
      "client/src/pages/Onboarding.tsx",
      "client/src/components/onboarding/TemplatePreview.tsx",
    ]) {
      const offenders = read(path)
        .split("\n")
        .map((line, index) => ({ line, number: index + 1 }))
        .filter(
          ({ line }) =>
            ARABIC.test(line) && !line.trim().startsWith("//")
        );
      expect(offenders, `${path}: ${JSON.stringify(offenders)}`).toEqual([]);
    }
  });
});
