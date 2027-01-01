/* @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorField } from "./ColorField";

const EDITOR_FILES = [
  "client/src/storefront/editor/ColorField.tsx",
  "client/src/storefront/editor/ContentPanel.tsx",
  "client/src/storefront/editor/ThemePanel.tsx",
  "client/src/storefront/editor/SectionSettingsDialog.tsx",
  "client/src/storefront/builder/BuilderPage.tsx",
];

function renderWithLanguage(ui: React.ReactElement) {
  localStorage.setItem("ordream:locale", "ar");
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

describe("editor accessibility regressions", () => {
  afterEach(() => cleanup());

  it("uses 44px touch targets for the color swatch, text field, and reset button", () => {
    const onChange = vi.fn();
    const { container } = renderWithLanguage(
      <ColorField value="#0F766E" onChange={onChange} ariaLabel="اللون" />
    );
    const swatch = container.querySelector(
      'input[type="color"]'
    ) as HTMLInputElement;
    expect(swatch.className).toContain("h-11");
    expect(swatch.className).toContain("w-12");
    const text = container.querySelector(
      'input[type="text"]'
    ) as HTMLInputElement;
    expect(text.className).toContain("min-h-11");
    const reset = screen.getByRole("button", { name: "افتراضي" });
    expect(reset.className).toContain("min-h-11");
    fireEvent.click(reset);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("removes low-contrast gray text colors from editor/builder UI", () => {
    for (const file of EDITOR_FILES) {
      const source = readFileSync(file, "utf8").toLowerCase();
      expect(source, file).not.toContain("#9fb0ac");
      expect(source, file).not.toContain("#7b8a86");
      expect(source, file).not.toContain("#8a938d");
    }
  });
});
