// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Settings from "./Settings";

const setLocation = vi.fn();
const saveDomain = vi.fn();
const changePassword = vi.fn();

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { name: "مالك المتجر", email: "owner@example.com" },
    loading: false,
    logout: vi.fn(),
  }),
}));
vi.mock("wouter", () => ({ useLocation: () => ["/settings", setLocation] }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      changePassword: {
        useMutation: () => ({ mutate: changePassword, isPending: false }),
      },
    },
    connecteurs: {
      list: {
        useQuery: () => ({
          data: [
            {
              kind: "facebook_domain",
              domain: "old.example.com",
              verificationCode: "old",
              enabled: false,
            },
          ],
          refetch: vi.fn(),
        }),
      },
      save: { useMutation: () => ({ mutate: saveDomain, isPending: false }) },
    },
  },
}));

describe("Settings", () => {
  it("starts with profile, opens the menu sections, and saves a domain", () => {
    render(<Settings />);
    expect(screen.getByRole("heading", { name: "الملف الشخصي" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /القائمة/ }));
    fireEvent.click(screen.getAllByRole("button", { name: /اسم النطاق/ })[1]);
    expect(screen.getByRole("heading", { name: "اسم النطاق" })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("store.example.com"), {
      target: { value: "shop.example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /حفظ إعدادات النطاق/ }));
    expect(saveDomain).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "facebook_domain",
        domain: "shop.example.com",
      })
    );
  });

  it("validates and submits the change-password form", () => {
    const { container } = render(<Settings />);
    const passwords = Array.from(
      container.querySelectorAll('input[type="password"]')
    ) as HTMLInputElement[];
    expect(passwords).toHaveLength(3);
    fireEvent.change(passwords[0], { target: { value: "old-password" } });
    fireEvent.change(passwords[1], { target: { value: "new-password" } });
    fireEvent.change(passwords[2], { target: { value: "different" } });
    fireEvent.click(
      screen.getByRole("button", { name: /تحديث كلمة المرور/ })
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "تأكيد كلمة المرور غير مطابق"
    );
    expect(changePassword).not.toHaveBeenCalled();

    fireEvent.change(passwords[2], { target: { value: "new-password" } });
    fireEvent.click(
      screen.getByRole("button", { name: /تحديث كلمة المرور/ })
    );
    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: "old-password",
      newPassword: "new-password",
    });
  });
});
