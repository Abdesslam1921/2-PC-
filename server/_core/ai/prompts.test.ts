import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearPromptCache,
  composeSystemPrompt,
  loadFeaturePromptGuides,
  loadPromptGuide,
  promptFilePath,
  systemPromptForFeature,
} from "./prompts";

beforeEach(() => clearPromptCache());

describe("server-side prompt guides", () => {
  it("loads darija and landing guides with the truthfulness rule", () => {
    const darija = loadPromptGuide("darija-dz");
    const landing = loadPromptGuide("landing-page");
    expect(promptFilePath("darija-dz").endsWith(path.join("prompts", "darija-dz.md"))).toBe(true);
    expect(darija).toContain("ممنوع اختراع أسعار أو تقييمات أو مخزون أو ضمانات غير موجودة");
    expect(landing).toContain("ممنوع اختراع أسعار أو تقييمات أو مخزون أو ضمانات غير موجودة");
    expect(darija).toContain("الدارجة الجزائرية");
    expect(darija).toContain("قواعد الصياغة المشتركة");
    expect(darija).toContain("بلا ترجمة حرفية");
    expect(landing).toContain("AIDA");
  });

  it("maps guides to features that need them", () => {
    expect(loadFeaturePromptGuides("chat_buyer").join("\n")).toContain("الدارجة");
    expect(loadFeaturePromptGuides("chat_owner").join("\n")).toContain("الدارجة");
    expect(loadFeaturePromptGuides("shark_cod_ai").join("\n")).toContain("الدارجة");
    const landing = loadFeaturePromptGuides("landing_ai").join("\n");
    expect(landing).toContain("AIDA");
    expect(landing).toContain("الدارجة");
    const ab = loadFeaturePromptGuides("ab_testing").join("\n");
    expect(ab).toContain("AIDA");
    expect(ab).toContain("الدارجة");
    expect(loadFeaturePromptGuides("template_ai")).toEqual([]);
  });

  it("composes the base system prompt before the guides", () => {
    const composed = systemPromptForFeature("chat_buyer", "قاعدة أساسية");
    expect(composed.startsWith("قاعدة أساسية")).toBe(true);
    expect(composed).toContain("ممنوع اختراع أسعار");
    expect(composeSystemPrompt("", [])).toBe("");
  });

  it("reloads a guide when the file changes on disk", () => {
    const file = promptFilePath("darija-dz");
    const original = fs.readFileSync(file, "utf8");
    try {
      const first = loadPromptGuide("darija-dz");
      fs.writeFileSync(file, original + "\nسطر تجريبي", "utf8");
      const future = new Date(Date.now() + 5000);
      fs.utimesSync(file, future, future);
      const second = loadPromptGuide("darija-dz");
      expect(second).not.toBe(first);
      expect(second).toContain("سطر تجريبي");
    } finally {
      fs.writeFileSync(file, original, "utf8");
      clearPromptCache();
    }
  });
});
