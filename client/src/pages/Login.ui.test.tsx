// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/components/BrandLockup", () => ({
  BrandLockup: () => <div>BrandLockup</div>,
}));

import Login from "./Login";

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
    render(<Login />);
    expect(screen.getByRole("heading", { name: "تسجيل الدخول" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "إنشاء حساب" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
    expect(screen.queryByLabelText(/واتساب/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /إظهار كلمة المرور/ })
    ).toBeTruthy();
  });

  it("shows registration and Google login only when enabled", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: true,
    };
    render(<Login />);
    expect(screen.getByRole("button", { name: /Google/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "إنشاء حساب" }));
    expect(
      screen.getByRole("heading", { name: "إنشاء حساب جديد" })
    ).toBeTruthy();
  });

  it("opens the register tab from ?mode=register", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    window.history.replaceState({}, "", "/login?mode=register");
    render(<Login />);
    expect(
      screen.getByRole("heading", { name: "إنشاء حساب جديد" })
    ).toBeTruthy();
    expect(screen.getByLabelText("الاسم الكامل")).toBeTruthy();
  });

  it("toggles password visibility", () => {
    mocks.config.data = {
      registrationEnabled: false,
      googleLoginEnabled: false,
    };
    render(<Login />);
    const password = screen.getByPlaceholderText("••••••••");
    expect(password.getAttribute("type")).toBe("password");
    fireEvent.click(
      screen.getByRole("button", { name: "إظهار كلمة المرور" })
    );
    expect(password.getAttribute("type")).toBe("text");
    fireEvent.click(
      screen.getByRole("button", { name: "إخفاء كلمة المرور" })
    );
    expect(password.getAttribute("type")).toBe("password");
  });

  it("highlights the linked scene card when a field receives focus", () => {
    mocks.config.data = {
      registrationEnabled: false,
      googleLoginEnabled: false,
    };
    const { container } = render(<Login />);
    const emailCard = container.querySelector(
      '[data-linked-field="email"]'
    ) as HTMLElement;
    const passwordCard = container.querySelector(
      '[data-linked-field="password"]'
    ) as HTMLElement;
    expect(emailCard).toBeTruthy();
    expect(passwordCard).toBeTruthy();
    expect(emailCard.classList.contains("is-linked")).toBe(false);

    fireEvent.focus(screen.getByPlaceholderText("name@example.com"));
    expect(emailCard.classList.contains("is-linked")).toBe(true);

    fireEvent.focus(screen.getByPlaceholderText("••••••••"));
    expect(passwordCard.classList.contains("is-linked")).toBe(true);
    expect(emailCard.classList.contains("is-linked")).toBe(false);
  });
});
