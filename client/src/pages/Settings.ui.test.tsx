// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Settings from "./Settings";
import { LanguageProvider } from "@/i18n/LanguageContext";

const setLocation = vi.fn();
const saveDomain = vi.fn();
const changePassword = vi.fn();
const updateStoreName = vi.fn();
const updateLegalSettings = vi.fn();
const refetchStore = vi.fn();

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
    stores: {
      active: {
        useQuery: () => ({
          data: { name: "متجر عبدو" },
          refetch: refetchStore,
        }),
      },
      updateName: {
        useMutation: () => ({ mutate: updateStoreName, isPending: false }),
      },
      getPublicSettings: {
        useQuery: () => ({
          data: {
            storeName: "متجر عبدو",
            contact: {
              phone: "0550000000",
              email: "",
              address: "",
              rc: "",
              nif: "",
            },
            legal: { privacy: "", terms: "", returns: "" },
          },
          refetch: vi.fn(),
        }),
      },
      updatePublicSettings: {
        useMutation: () => ({
          mutate: updateLegalSettings,
          isPending: false,
        }),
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
  afterEach(() => cleanup());

  beforeEach(() => {
    localStorage.setItem("ordream:locale", "ar");
  });

  it("starts with profile, opens the menu sections, and saves a domain", () => {
    render(<LanguageProvider><Settings /></LanguageProvider>);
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
    const { container } = render(<LanguageProvider><Settings /></LanguageProvider>);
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

  it("edits and saves the store name from settings", () => {
    render(<LanguageProvider><Settings /></LanguageProvider>);
    const input = screen.getByPlaceholderText("اسم المتجر") as HTMLInputElement;
    expect(input.value).toBe("متجر عبدو");
    fireEvent.change(input, { target: { value: "  متجر جديد  " } });
    fireEvent.click(screen.getByRole("button", { name: /حفظ اسم المتجر/ }));
    expect(updateStoreName).toHaveBeenCalledWith({ name: "متجر جديد" });

    fireEvent.change(input, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: /حفظ اسم المتجر/ }));
    expect(screen.getByRole("alert").textContent).toContain(
      "اسم المتجر مطلوب"
    );
  });

  it("edits and saves store contact, RC/NIF and legal pages", () => {
    render(<LanguageProvider><Settings /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: /القائمة/ }));
    fireEvent.click(
      screen.getAllByRole("button", { name: /المتجر والقانونية/ })[1]
    );
    expect(
      screen.getByRole("heading", { name: "المتجر والقانونية" })
    ).toBeTruthy();
    const phone = screen.getByDisplayValue("0550000000");
    fireEvent.change(phone, { target: { value: "0661234567" } });
    fireEvent.change(screen.getAllByPlaceholderText("اختياري")[0], {
      target: { value: "RC-9988" },
    });
    fireEvent.change(
      screen.getAllByPlaceholderText(
        "اتركه فارغًا لاستخدام النص الافتراضي"
      )[0],
      { target: { value: "نص سياسة الخصوصية المخصص" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /حفظ معلومات المتجر والصفحات القانونية/,
      })
    );
    expect(updateLegalSettings).toHaveBeenCalledWith({
      contact: {
        phone: "0661234567",
        email: "",
        address: "",
        rc: "RC-9988",
        nif: "",
      },
      legal: {
        privacy: "نص سياسة الخصوصية المخصص",
        terms: "",
        returns: "",
      },
    });
  });

  it("shows honest notifications state without fake switches", () => {
    render(<LanguageProvider><Settings /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: /القائمة/ }));
    fireEvent.click(screen.getAllByRole("button", { name: /الإشعارات/ })[1]);
    expect(screen.getByRole("heading", { name: "الإشعارات" })).toBeTruthy();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryByText("تحديثات المتجر")).toBeNull();
    expect(
      screen.getByText(/لا توجد مفاتيح إشعارات محلية غير محفوظة/)
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /فتح Connecteurs لإدارة الإشعارات/ })
    );
    expect(setLocation).toHaveBeenCalledWith("/connecteurs");
  });
});
