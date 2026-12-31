// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  meData: null as null | { id: number; name?: string },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      me: {
        useQuery: () => ({ data: mocks.meData }),
      },
    },
  },
}));

import SaasLanding from "./SaasLanding";

afterEach(() => {
  cleanup();
  mocks.meData = null;
});

describe("SaaS landing page", () => {
  it("shows login for guests and dashboard only for a real session", () => {
    const { container, unmount } = render(<SaasLanding />);
    const guestCta = container.querySelector(".nav-cta");
    expect(guestCta?.textContent?.trim()).toBe("تسجيل الدخول");
    expect(guestCta?.getAttribute("href")).toBe("/login");
    expect(container.querySelector(".nav")?.textContent).not.toContain(
      "لوحة التحكم"
    );
    unmount();

    mocks.meData = { id: 7, name: "Test" };
    const { container: authed } = render(<SaasLanding />);
    const authedCta = authed.querySelector(".nav-cta");
    expect(authedCta?.textContent?.trim()).toBe("لوحة التحكم");
    expect(authedCta?.getAttribute("href")).toBe("/dashboard");
  });

  it("routes template preview to /templates and plan buttons to signup", () => {
    const { container } = render(<SaasLanding />);
    const templatesLink = screen.getByRole("link", { name: "شاهد القوالب" });
    expect(templatesLink.getAttribute("href")).toBe("/templates");
    expect(container.querySelectorAll('a[href="/store"]').length).toBe(0);
    expect(
      screen.getByText("الخطط الأربع")
    ).toBeTruthy();
    expect(screen.getByText("وين تروح فلوسي؟")).toBeTruthy();
    expect(container.textContent).toContain(
      "الخطط ومزاياها معروضة للعرض فقط: لا يوجد دفع ولا اشتراك ولا تفعيل تلقائي حاليًا، والمزايا المذكورة قابلة للتغيير قبل الإطلاق."
    );

    const signupLinks = Array.from(
      container.querySelectorAll('a[href="/login?mode=register"]')
    );
    // 4 plan CTAs + finale CTA.
    expect(signupLinks.length).toBe(5);
    const planLinks = Array.from(
      container.querySelectorAll(".plan-grid a")
    );
    expect(planLinks.length).toBe(4);
    planLinks.forEach(link => {
      expect(link.getAttribute("href")).toBe("/login?mode=register");
      expect(link.textContent?.trim()).toBe("أنشئ حسابك");
    });
    expect(container.querySelectorAll('a[href="/login"]').length).toBeGreaterThan(
      0
    );
  });

  it("removes unverified social proof and marks examples and future features", () => {
    const { container } = render(<SaasLanding />);
    const text = container.textContent ?? "";
    [
      "1200",
      "1000",
      "~90",
      "أميرة",
      "ياسين",
      "نورة",
      "كلمات وصلتنا بهدوء",
      "+1 000",
      "4 أشهر",
    ].forEach(phrase => expect(text).not.toContain(phrase));

    expect(text).toContain("إطلاق مبكر");
    expect(text).toContain("نبني مع أول التجار");
    expect(text).toContain("مثال عرض توضيحي");
    expect(text).toContain("تطبيق جوّال · قريبًا");
    expect(text).toContain("OrderClean");
    expect(text).toContain("Turnstile");
    expect(container.querySelector(".stage-toast")?.textContent).toBe(
      "طلب جديد · ياليدين"
    );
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
