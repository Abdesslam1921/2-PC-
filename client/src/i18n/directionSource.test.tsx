/* @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider, useLanguage } from "./LanguageContext";
import { STORAGE_KEY } from "./locales";

const appSource = readFileSync("client/src/App.tsx", "utf8");
const layoutSource = readFileSync(
  "client/src/components/DashboardLayout.tsx",
  "utf8"
);
const globalCss = readFileSync("client/src/index.css", "utf8");

const FIXED_RTL = /dir\s*=\s*["']rtl["']|direction\s*:\s*rtl/i;

function Probe() {
  const { locale, setLocale } = useLanguage();
  return (
    <div>
      <output data-testid="locale">{locale}</output>
      <button type="button" onClick={() => setLocale("ar")}>
        ar
      </button>
      <button type="button" onClick={() => setLocale("en")}>
        en
      </button>
      <button type="button" onClick={() => setLocale("fr")}>
        fr
      </button>
    </div>
  );
}

function renderAt(locale: "ar" | "en" | "fr") {
  localStorage.setItem(STORAGE_KEY, locale);
  cleanup();
  render(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>
  );
}

describe("dashboard direction follows the language system", () => {
  afterEach(cleanup);

  it("has no hardcoded RTL direction in App, the shell or global CSS", () => {
    expect(appSource, "App.tsx").not.toMatch(FIXED_RTL);
    expect(layoutSource, "DashboardLayout.tsx").not.toMatch(FIXED_RTL);
    expect(globalCss, "index.css").not.toMatch(FIXED_RTL);
  });

  it("syncs document.documentElement lang and dir for ar/rtl, en/ltr, fr/ltr", async () => {
    const user = userEvent.setup();

    renderAt("ar");
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");

    await user.click(screen.getByRole("button", { name: "en" }));
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");

    await user.click(screen.getByRole("button", { name: "fr" }));
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");

    await user.click(screen.getByRole("button", { name: "ar" }));
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });
});