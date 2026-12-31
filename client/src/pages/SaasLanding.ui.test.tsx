// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

window.matchMedia = vi.fn().mockImplementation(query => ({
  matches: false,
  media: query,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}));

vi.mock("wouter", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import SaasLanding from "./SaasLanding";

afterEach(() => cleanup());

describe("SaaS landing page", () => {
  it("renders the hero, plans, and CTA links to the auth page", () => {
    const { container } = render(<SaasLanding />);
    expect(
      screen.getByRole("heading", {
        name: /متجرك يبدأ بهدوء/,
      })
    ).toBeTruthy();
    expect(screen.getByText("الخطط الأربع")).toBeTruthy();
    expect(screen.getByText("الخطط في هذه الصفحة صناديق عرض فقط: لا يوجد دفع ولا اشتراك ولا تفعيل تلقائي. كل الأزرار تنقلك إلى إنشاء حساب.", { exact: false })).toBeTruthy();

    const signupLinks = Array.from(
      container.querySelectorAll('a[href="/login?mode=register"]')
    );
    // Hero primary, 4 plan CTAs, finale CTA.
    expect(signupLinks.length).toBe(6);
    const loginLinks = container.querySelectorAll('a[href="/login"]');
    expect(loginLinks.length).toBeGreaterThan(0);
  });

  it("uses local assets and internal routes only", () => {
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
    expect(container.querySelector('link[href*="fonts.googleapis"]')).toBeNull();
  });
});
