/* @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "./LanguageContext";
import { STORAGE_KEY } from "./locales";
import { LanguageSwitcher } from "./LanguageSwitcher";

function renderSwitcher(props: { compact?: boolean }) {
  localStorage.setItem(STORAGE_KEY, "en");
  cleanup();
  render(
    <LanguageProvider>
      <LanguageSwitcher {...props} />
    </LanguageProvider>
  );
}

afterEach(cleanup);

describe("LanguageSwitcher", () => {
  it("compact renders a fixed icon button with no select and no AR/EN/FR text", () => {
    renderSwitcher({ compact: true });
    const button = screen.getByRole("button", { name: "Language" });
    expect(button).toBeTruthy();
    expect(button.querySelector("svg")).toBeTruthy();
    expect(button.textContent).toBe("");
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("default (login) renders a full select with complete labels and current value", () => {
    renderSwitcher({});
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(select.value).toBe("en");
    expect(screen.getByRole("option", { name: "العربية" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "English" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Français" })).toBeTruthy();
  });
});