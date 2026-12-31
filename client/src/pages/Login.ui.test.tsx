// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { dictionaries } from "@/i18n/dictionaries";

const mocks = vi.hoisted(() => ({
  config: {
    data: { registrationEnabled: false, googleLoginEnabled: false },
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    auth: {
      me: { useQuery: () => ({ data: null, isLoading: false }) },
      config: { useQuery: () => mocks.config },
      login: {
        useMutation: () => ({
          mutate: vi.fn(),
          error: null,
          isPending: false,
          reset: vi.fn(),
        }),
      },
      register: {
        useMutation: () => ({
          mutate: vi.fn(),
          error: null,
          isPending: false,
          reset: vi.fn(),
        }),
      },
    },
  },
}));

import Login from "./Login";

const ar = (k: string) => (dictionaries.ar as Record<string, string>)[k] ?? k;

function renderWithProvider(ui: React.ReactElement) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/login");
});

describe("Login page feature gating", () => {
  it("hides registration and Google login when both are disabled", () => {
    mocks.config.data = {
      registrationEnabled: false,
      googleLoginEnabled: false,
    };
    renderWithProvider(<Login />);
    expect(screen.getByRole("heading", { name: ar("auth.login.title") })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: ar("auth.tab.register") })).toBeNull();
    expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
    expect(screen.getByRole("button", { name: ar("auth.button.login") })).toBeTruthy();
  });

  it("uses the atelier identity without duplicating other product names", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = renderWithProvider(<Login />);
    expect(screen.getByText(ar("auth.brand"))).toBeTruthy();
    expect(container.textContent).not.toContain("abdou store");
    expect(container.textContent).not.toContain("LOBBY OF ADMIN");
  });

  it("shows registration and Google login only when enabled", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: true,
    };
    renderWithProvider(<Login />);
    expect(screen.getByRole("button", { name: /Google/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: ar("auth.tab.register") }));
    expect(
      screen.getByRole("heading", { name: ar("auth.register.title") })
    ).toBeTruthy();
  });

  it("opens the register tab from ?mode=register and shows clear hints", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    window.history.replaceState({}, "", "/login?mode=register");
    const { container } = renderWithProvider(<Login />);
    expect(
      screen.getByRole("heading", { name: ar("auth.register.title") })
    ).toBeTruthy();
    expect(screen.getByLabelText(ar("auth.label.name")).getAttribute("placeholder")).toBe(ar("auth.placeholder.name"));
    expect(
      screen.getByText(ar("auth.passwordHint"))
    ).toBeTruthy();
    expect(container.textContent).toContain(ar("auth.terms.register"));
  });

  it("switches the terms wording between login and register", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = renderWithProvider(<Login />);
    expect(container.textContent).toContain(ar("auth.terms.login"));
    fireEvent.click(screen.getByRole("tab", { name: ar("auth.tab.register") }));
    expect(container.textContent).toContain(ar("auth.terms.register"));
  });

  it("uses an RTL placeholder for the register password and plain terms text", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    window.history.replaceState({}, "", "/login?mode=register");
    const { container } = renderWithProvider(<Login />);
    const password = screen.getByPlaceholderText(ar("auth.placeholder.passwordMin"));
    expect(password.classList.contains("auth-input--rtl-placeholder")).toBe(true);
    expect(container.querySelector(".auth-demo-note")?.textContent).toContain(ar("auth.demoNote"));
    const terms = container.querySelector(".auth-terms");
    expect(terms?.querySelectorAll("a").length).toBe(0);
    expect(terms?.textContent).toContain(ar("auth.terms.register"));
  });

  it("toggles password visibility", () => {
    mocks.config.data = {
      registrationEnabled: false,
      googleLoginEnabled: false,
    };
    renderWithProvider(<Login />);
    const password = screen.getByPlaceholderText(ar("auth.placeholder.password"));
    expect(password.getAttribute("type")).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: ar("auth.password.show") }));
    expect(password.getAttribute("type")).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: ar("auth.password.hide") }));
    expect(password.getAttribute("type")).toBe("password");
  });});

describe("login direct text scan", () => {
  it("only branded seal letter remains in Login.tsx", () => {
    const src = readFileSync(__dirname + "/Login.tsx", "utf8");
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      if (/[\u0600-\u06FF]/.test(line)) {
        expect(line.trim()).toBe("ع");
        expect(i + 1).toBe(197);
      }
    });
  });
});
