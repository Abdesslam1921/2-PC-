import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AI_FEATURES } from "./_core/ai/features";

function read(relative: string): string {
  return fs.readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("AI provider architecture contracts", () => {
  it("documents every feature provider/model/key/enabled env var in .env.example with Arabic comments", () => {
    const envExample = read(".env.example");
    expect(envExample).toContain("GEMINI_API_KEY=");
    expect(envExample).toContain("OPENAI_API_KEY=");
    expect(envExample).toContain("ANTHROPIC_API_KEY=");
    expect(envExample).toContain("DEEPSEEK_API_KEY=");
    expect(envExample).not.toMatch(/^AI_API_KEY=/m);
    expect(envExample).not.toMatch(/^AI_API_URL=/m);
    expect(envExample).not.toMatch(/^AI_API_MODEL=/m);
    for (const def of AI_FEATURES) {
      for (const suffix of [
        "ENABLED",
        "PROVIDER",
        "MODEL",
        "API_KEY",
        "RATE_LIMIT",
        "MONTHLY_CAP",
      ]) {
        expect(envExample).toContain(`${def.envPrefix}_${suffix}=`);
      }
    }
    expect(envExample).toContain("شات الزبون العام");
    expect(envExample).toContain("مولد صفحات الهبوط");
    expect(envExample).toContain("صفحات الهبوط");
  });

  it("ships prompt guides with the mandatory truthfulness rule", () => {
    for (const file of ["prompts/darija-dz.md", "prompts/landing-page.md"]) {
      const content = read(file);
      expect(content).toContain(
        "ممنوع اختراع أسعار أو تقييمات أو مخزون أو ضمانات غير موجودة"
      );
    }
  });

  it("has no AI provider key in client code and no legacy Forge/Manus AI endpoint in AI helpers", () => {
    const clientFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
          clientFiles.push(full);
        }
      }
    };
    walk(path.join(process.cwd(), "client", "src"));
    const clientSource = clientFiles.map(file => fs.readFileSync(file, "utf8")).join("\n");
    for (const keyName of [
      "GEMINI_API_KEY",
      "OPENAI_API_KEY",
      "ANTHROPIC_API_KEY",
      "DEEPSEEK_API_KEY",
      "AI_API_KEY",
    ]) {
      expect(clientSource).not.toContain(keyName);
    }

    const llmSource = read("server/_core/llm.ts");
    const imageSource = read("server/_core/imageGeneration.ts");
    for (const source of [llmSource, imageSource]) {
      expect(source).not.toContain("forge.manus.im");
      expect(source).not.toContain("BUILT_IN_FORGE_API");
      expect(source).not.toContain("gpt-5-mini");
      expect(source).not.toContain("gemini-3-flash-preview");
    }
  });

  it("loads prompt guides and passes feature keys in chat, Shark COD, landing and A/B call sites", () => {
    const chat = read("server/chatbot.ts");
    expect(chat).toContain("systemPromptForFeature(feature, systemPrompt)");
    expect(chat).toContain("scopeKey");
    expect(chat).toContain('"chat_buyer"');
    expect(chat).toContain('"chat_owner"');
    expect(chat).toMatch(/feature,\s+scopeKey/);

    const landing = read("server/landingGeneration.ts");
    expect(landing).toMatch(/systemPromptForFeature\(\s*"landing_ai"/);
    expect(landing).toContain('feature: "landing_ai"');

    const ab = read("server/routers/abTesting.ts");
    expect(ab).toMatch(/systemPromptForFeature\(\s*"ab_testing"/);
    expect(ab).toContain('feature: "ab_testing"');

    const shark = read("server/routers/sharkCod.ts");
    expect(shark).toContain('systemPromptForFeature("shark_cod_ai"');
    expect(shark).not.toContain("apiKey: aiSettings");
    expect(shark).toContain('feature: "shark_cod_ai"');
  });
});
