/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { ThemePanel } from "./ThemePanel";
import {
  DEFAULT_MODERN_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const makeConfig = (): StorefrontConfig =>
  JSON.parse(JSON.stringify(DEFAULT_MODERN_CONFIG)) as StorefrontConfig;

function Harness({
  onConfig,
  initial,
}: {
  onConfig: (config: StorefrontConfig) => void;
  initial?: StorefrontConfig;
}) {
  const [cfg, setCfg] = useState<StorefrontConfig>(initial ?? makeConfig());
  return (
    <ThemePanel
      config={cfg}
      onChange={next => {
        onConfig(next);
        setCfg(next);
      }}
    />
  );
}

const colorsOf = (cfg: StorefrontConfig) =>
  ((cfg.theme as Record<string, unknown> | undefined)?.colors ?? {}) as Record<
    string,
    string
  >;

function renderWithLanguage(ui: React.ReactElement) {
  localStorage.setItem("ordream:locale", "ar");
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

describe("ThemePanel primary→hover derivation", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("derives the hover color when the primary color changes", () => {
    let latest = makeConfig();
    renderWithLanguage(
      <Harness
        onConfig={next => {
          latest = next;
        }}
      />
    );
    const colorInputs = document.querySelectorAll('input[type="color"]');
    expect(colorInputs.length).toBeGreaterThan(1);
    fireEvent.change(colorInputs[0], { target: { value: "#c81e1e" } });
    expect(colorsOf(latest)["--sf-color-primary"]).toBe("#c81e1e");
    expect(colorsOf(latest)["--sf-color-primary-hover"]).toBe("#A01818");
  });

  it("keeps a manually edited hover color when primary changes again", () => {
    let latest = makeConfig();
    renderWithLanguage(
      <Harness
        onConfig={next => {
          latest = next;
        }}
      />
    );
    const colorInputs = () => document.querySelectorAll('input[type="color"]');
    fireEvent.change(colorInputs()[1], { target: { value: "#7f1d1d" } });
    expect(colorsOf(latest)["--sf-color-primary-hover"]).toBe("#7f1d1d");
    fireEvent.change(colorInputs()[0], { target: { value: "#2563eb" } });
    expect(colorsOf(latest)["--sf-color-primary"]).toBe("#2563eb");
    expect(colorsOf(latest)["--sf-color-primary-hover"]).toBe("#7f1d1d");
  });

  it("restores a pre-7.2 saved theme with its explicit hover unchanged", () => {
    const legacyTheme = {
      colors: {
        "--sf-color-primary": "#0F766E",
        "--sf-color-primary-hover": "#004D40",
        "--sf-color-primary-foreground": "#FFFFFF",
      },
    };
    localStorage.setItem(
      "sf-saved-themes",
      JSON.stringify([
        {
          id: "old",
          name: "Saved before 7.2",
          theme: legacyTheme,
          savedAt: "2026-01-01T00:00:00.000Z",
        },
      ])
    );
    let latest = makeConfig();
    renderWithLanguage(
      <Harness
        onConfig={next => {
          latest = next;
        }}
      />
    );
    const restore = screen
      .getAllByRole("button")
      .find(button =>
        (button.textContent || "").includes("\u0627\u0633\u062a\u0631\u062c\u0627\u0639")
      );
    expect(restore).toBeTruthy();
    fireEvent.click(restore!);
    const restored = colorsOf(latest);
    expect(restored["--sf-color-primary"]).toBe("#0F766E");
    expect(restored["--sf-color-primary-hover"]).toBe("#004D40");
    expect(restored["--sf-color-primary-foreground"]).toBe("#FFFFFF");
    const tokens = resolveStorefrontTokens(latest.templateKey, latest.theme);
    expect(tokens["--sf-color-primary-hover"]).toBe("#004D40");
  });
});
