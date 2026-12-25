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
      login: { useMutation: () => ({ mutate: vi.fn(), error: null, isPending: false }) },
      register: {
        useMutation: () => ({ mutate: vi.fn(), error: null, isPending: false }),
      },
    },
  },
}));

vi.mock("@/components/BrandLockup", () => ({
  BrandLockup: () => <div>BrandLockup</div>,
}));

import Login from "./Login";

afterEach(() => cleanup());

describe("Login page feature gating", () => {
  it("hides registration and Google login when both are disabled", () => {
    mocks.config.data = {
      registrationEnabled: false,
      googleLoginEnabled: false,
    };
    render(<Login />);
    expect(screen.getByRole("heading", { name: "تسجيل الدخول" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /حساب جديد/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
  });

  it("shows registration and Google login only when enabled", () => {
    mocks.config.data = {
      registrationEnabled: true,
      googleLoginEnabled: true,
    };
    render(<Login />);
    expect(screen.getByRole("button", { name: /Google/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /حساب جديد/ }));
    expect(
      screen.getByRole("heading", { name: "إنشاء حساب جديد" })
    ).toBeTruthy();
  });
});
