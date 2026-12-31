// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import SaasLanding from "./SaasLanding";

afterEach(() => cleanup());

describe("SaaS landing page", () => {
  it("renders the original hero, plans, FAQ, and route links", () => {
    const { container } = render(<SaasLanding />);
    expect(
      screen.getByRole("heading", { name: /متجرك يبدأ بهدوء/ })
    ).toBeTruthy();
    expect(screen.getByText("الخطط الأربع")).toBeTruthy();
    expect(screen.getByText("وين تروح فلوسي؟")).toBeTruthy();
    expect(
      screen.getByText(
        "الخطط صناديق عرض فقط — لا يوجد دفع أو اشتراك أو تفعيل تلقائي حاليًا."
      )
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "تحدث معنا" }).getAttribute("href")).toBe(
      "#ask"
    );

    const signupLinks = Array.from(
      container.querySelectorAll('a[href="/login?mode=register"]')
    );
    // 3 plan CTAs + finale CTA.
    expect(signupLinks.length).toBe(4);
    expect(container.querySelectorAll('a[href="/login"]').length).toBeGreaterThan(
      0
    );
    expect(container.querySelector('a[href="/store"]')).toBeTruthy();
  });

  it("restores the dark fabric preview, cream finale, and local assets", () => {
    const { container } = render(<SaasLanding />);
    const links = Array.from(container.querySelectorAll("a")).map(
      link => link.getAttribute("href") ?? ""
    );
    links.forEach(href => {
      expect(href.startsWith("http")).toBe(false);
      expect(href).not.toContain(".html");
    });
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".shot-img")?.textContent).toBe("");
    expect(container.querySelector(".hero-stage .shot-img")).toBeTruthy();
    expect(container.querySelector(".finale")).toBeTruthy();
    expect(container.querySelector('link[href*="fonts.googleapis"]')).toBeNull();
  });

  it("skips the opening gate on click", () => {
    const { container } = render(<SaasLanding />);
    const gate = container.querySelector(".gate") as HTMLElement | null;
    expect(gate).toBeTruthy();
    if (gate) fireEvent.click(gate);
    expect(gate?.classList.contains("is-open")).toBe(true);
  });

  it("keeps Noto Naskh Arabic and Aref Ruqaa self-hosted in the global font sheet", () => {
    const indexCss = readFileSync(
      path.resolve(process.cwd(), "client/src/index.css"),
      "utf8"
    );
    expect(indexCss).toContain('font-family: "Aref Ruqaa"');
    expect(indexCss).toContain('font-family: "Noto Naskh Arabic"');
    expect(indexCss).toContain("arefruqaa-400-arabic.woff2");
    expect(indexCss).toContain("notonaskharabic-700-arabic.woff2");
  });
});
