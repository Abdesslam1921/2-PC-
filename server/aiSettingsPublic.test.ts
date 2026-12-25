import { describe, expect, it } from "vitest";
import { toPublicAiSettings } from "./aiSettingsPublic";

describe("toPublicAiSettings", () => {
  it("never exposes apiKey or includes it in the returned object", () => {
    const result = toPublicAiSettings({
      provider: "openai",
      apiUrl: "https://api.example.com",
      model: "gpt-test",
      apiKey: "sk-super-secret",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    });
    expect(result).toEqual({
      configured: true,
      provider: "openai",
      apiUrl: "https://api.example.com",
      model: "gpt-test",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    });
    expect("apiKey" in result).toBe(false);
    expect(JSON.stringify(result)).not.toContain("sk-super-secret");
  });

  it("returns an empty configured=false shape when no row exists", () => {
    expect(toPublicAiSettings(null)).toEqual({
      configured: false,
      provider: null,
      apiUrl: null,
      model: null,
      updatedAt: null,
    });
  });
});
