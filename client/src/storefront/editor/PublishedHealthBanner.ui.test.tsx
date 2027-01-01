/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, describe, expect, it } from "vitest";
import { PublishedHealthBanner } from "./PublishedHealthBanner";

afterEach(cleanup);

function renderWithLanguage(ui: React.ReactElement) {
  localStorage.setItem("ordream:locale", "ar");
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

describe("PublishedHealthBanner", () => {
  it("warns the merchant and names the served fallback version", () => {
    renderWithLanguage(
      <PublishedHealthBanner
        health={{ ok: false, latestVersionNumber: 7, servedVersionNumber: 5 }}
      />
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("النسخة المنشورة فاسدة");
    expect(alert.textContent).toContain("v5");
  });

  it("mentions the Modern fallback when no earlier version is valid", () => {
    renderWithLanguage(
      <PublishedHealthBanner
        health={{ ok: false, latestVersionNumber: 7, servedVersionNumber: null }}
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Modern");
  });

  it("shows nothing when the published version is healthy", () => {
    renderWithLanguage(
      <PublishedHealthBanner
        health={{ ok: true, latestVersionNumber: 7, servedVersionNumber: 7 }}
      />
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows nothing when there is no published history", () => {
    renderWithLanguage(<PublishedHealthBanner health={undefined} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
