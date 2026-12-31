// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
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

  it("uses the atelier identity without duplicating other product names", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = render(<Login />);
    expect(screen.getByText("أتيليه عبد السلام")).toBeTruthy();
    expect(container.textContent).not.toContain("عبدو ستور");
    expect(container.textContent).not.toContain("لوحة إدارة المتجر");
    expect(container.textContent).not.toContain("منصة عبدو ستور");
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

  it("opens the register tab from ?mode=register and shows clear hints", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    window.history.replaceState({}, "", "/login?mode=register");
    const { container } = render(<Login />);
    expect(
      screen.getByRole("heading", { name: "إنشاء حساب جديد" })
    ).toBeTruthy();
    expect(screen.getByLabelText("الاسم الكامل").getAttribute("placeholder")).toBe(
      "الاسم"
    );
    expect(
      screen.getByText("يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.")
    ).toBeTruthy();
    expect(container.textContent).toContain(
      "بإنشاء الحساب أنت توافق على شروط الاستخدام وسياسة الخصوصية."
    );
  });

  it("switches the terms wording between login and register", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = render(<Login />);
    expect(container.textContent).toContain(
      "بالدخول أنت توافق على شروط الاستخدام وسياسة الخصوصية."
    );
    fireEvent.click(screen.getByRole("tab", { name: "إنشاء حساب" }));
    expect(container.textContent).toContain(
      "بإنشاء الحساب أنت توافق على شروط الاستخدام وسياسة الخصوصية."
    );
  });

  it("uses an RTL placeholder for the register password and plain terms text", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    window.history.replaceState({}, "", "/login?mode=register");
    const { container } = render(<Login />);
    const password = screen.getByPlaceholderText("8 أحرف على الأقل");
    expect(password.classList.contains("auth-input--rtl-placeholder")).toBe(true);
    expect(container.querySelector(".auth-demo-note")?.textContent).toContain(
      "أمثلة عرض توضيحية"
    );
    const terms = container.querySelector(".auth-terms");
    expect(terms?.querySelectorAll("a").length).toBe(0);
    expect(terms?.textContent).toContain(
      "بإنشاء الحساب أنت توافق على شروط الاستخدام وسياسة الخصوصية."
    );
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

  it("highlights the linked station and thread segment on field focus", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = render(<Login />);
    const emailCard = container.querySelector(
      '[data-linked-field="email"]'
    ) as HTMLElement;
    const passwordCard = container.querySelector(
      '[data-linked-field="password"]'
    ) as HTMLElement;
    const emailSegment = container.querySelector(
      '[data-thread-field="email"]'
    ) as Element;
    expect(emailCard).toBeTruthy();
    expect(passwordCard).toBeTruthy();
    expect(emailSegment).toBeTruthy();
    expect(emailCard.classList.contains("is-linked")).toBe(false);

    fireEvent.focus(screen.getByPlaceholderText("name@example.com"));
    expect(emailCard.classList.contains("is-linked")).toBe(true);
    expect(emailSegment.classList.contains("is-lit")).toBe(true);

    fireEvent.focus(screen.getByPlaceholderText("••••••••"));
    expect(passwordCard.classList.contains("is-linked")).toBe(true);
    expect(emailCard.classList.contains("is-linked")).toBe(false);
  });

  it("renders the mobile journey strip with seal and three stations", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: false,
    };
    const { container } = render(<Login />);
    const strip = container.querySelector(".auth-mobile-journey");
    expect(strip).toBeTruthy();
    expect(strip?.querySelectorAll(".auth-mj-node").length).toBe(4);
    expect(strip?.textContent).toContain("هوية محمية");
    expect(strip?.textContent).toContain("متجر جاهز");
    expect(strip?.textContent).toContain("تم التأكيد");
    expect(strip?.textContent).toContain("خرج للتوصيل");
  });
});

describe("landing/auth identity contract", () => {
  it("keeps the landing design tokens and breakpoints from the original CSS", () => {
    const css = readFileSync(
      path.resolve(process.cwd(), "client/src/styles/saas-landing.css"),
      "utf8"
    );
    [
      "--wrap: min(1080px, calc(100% - 40px))",
      "--cream: #fdf7ee",
      "--cream-2: #f5ecdd",
      "--ink: #0c2a26",
      "--brand: #0f766e",
      "--brand-dark: #0b5d57",
      "--brand-2: #14b8a6",
      "--gold: #f5b13d",
      "linear-gradient(145deg, #0f766e, #134e4a)",
      "max-width: 720px",
      "@media (max-width: 980px)",
      "@media (max-width: 720px)",
      "width: min(280px, 100%)",
      'font-family: "Aref Ruqaa", serif',
      'font-family: "Noto Naskh Arabic", serif',
    ].forEach(value => expect(css).toContain(value));
  });
});
