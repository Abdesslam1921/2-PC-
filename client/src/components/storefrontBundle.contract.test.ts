import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) =>
  readFileSync(path.join(process.cwd(), file), "utf8");

describe("product-page JS budget contract", () => {
  it("does not load Radix tooltip on every route from the app shell", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("@/components/ui/tooltip");
    expect(app).not.toContain("<TooltipProvider");
  });

  it("keeps FloatingChatbot free of the shared Radix button chunk", () => {
    const chatbot = read("client/src/components/FloatingChatbot.tsx");
    expect(chatbot).not.toContain("@/components/ui/button");
    expect(chatbot).not.toContain("@radix-ui/");
  });
});
