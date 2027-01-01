/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FunnelAiSetup from "./FunnelAiSetup";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  mutate: vi.fn(),
  open: vi.fn(),
}));

vi.stubGlobal("open", mocks.open);

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/funnels/ai", mocks.setLocation],
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: [
            {
              id: 5,
              title: "حقيبة عملية",
              price: "4200.00",
              images: [{ url: "/bag.png" }],
              variants: [],
            },
          ],
        }),
      },
    },
    landings: {
      createAiDraft: {
        useMutation: () => ({ mutate: mocks.mutate, isPending: false }),
      },
    },
  },
}));

async function reachSettings() {
  const user = userEvent.setup();
  render(<LanguageProvider><FunnelAiSetup /></LanguageProvider>);
  await user.selectOptions(screen.getByLabelText("اختر المنتج"), "5");
  return user;
}

async function submitDraft(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: "متابعة إعداد التصميم" })
  );
  await user.click(
    screen.getByRole("button", { name: "إنشاء المسودة بالذكاء الاصطناعي" })
  );
}

describe("FunnelAiSetup", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

beforeEach(() => {
  localStorage.setItem("ordream:locale", "ar");
});

  it("creates an AIDA draft from a real product after landing settings", async () => {
    const user = await reachSettings();
    await user.click(screen.getByRole("button", { name: /متوسط/ }));
    await user.type(
      screen.getByLabelText("مواصفات الكتابة المخصصة"),
      "ركز على التوصيل"
    );
    await user.click(
      screen.getByRole("button", { name: "متابعة إعداد التصميم" })
    );
    expect(screen.getByLabelText("مسار الرابط")).toBeTruthy();
    await user.clear(screen.getByLabelText("مسار الرابط"));
    await user.type(screen.getByLabelText("مسار الرابط"), "sac-pratique");
    await user.click(
      screen.getByRole("button", { name: "إنشاء المسودة بالذكاء الاصطناعي" })
    );
    expect(mocks.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 5,
        pageLength: "medium",
        notes: "ركز على التوصيل",
        settings: expect.objectContaining({
          slug: "sac-pratique",
          payment: "cod",
          framework: "AIDA",
        }),
      })
    );
    expect(mocks.mutate.mock.calls[0][0].settings).not.toHaveProperty("angle");
  });

  it("shows the three framework cards with their names and descriptions", async () => {
    await reachSettings();
    const aida = screen.getByRole("button", { name: /السبيكة AIDA/ });
    const pas = screen.getByRole("button", { name: /المنجم PAS/ });
    const bab = screen.getByRole("button", { name: /الصياغة BAB/ });
    expect(aida.textContent).toContain("قيمة واضحة وعرض مباشر");
    expect(pas.textContent).toContain("من الألم للحل");
    expect(bab.textContent).toContain("قبل خام وبعد واجد");
    expect(aida.getAttribute("aria-pressed")).toBe("true");
    expect(pas.getAttribute("aria-pressed")).toBe("false");
    expect(bab.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText(/ابنِ قصة المنتج وفق السبيكة AIDA/)).toBeTruthy();
  });

  it("sends the PAS and BAB frameworks correctly and updates the heading", async () => {
    const user = await reachSettings();
    await user.click(screen.getByRole("button", { name: /المنجم PAS/ }));
    expect(
      screen.getByRole("button", { name: /المنجم PAS/ }).getAttribute("aria-pressed")
    ).toBe("true");
    expect(screen.getByText(/ابنِ قصة المنتج وفق المنجم PAS/)).toBeTruthy();
    await submitDraft(user);
    expect(mocks.mutate.mock.calls[0][0].settings.framework).toBe("PAS");

    cleanup();
    vi.clearAllMocks();
    const secondUser = await reachSettings();
    await secondUser.click(screen.getByRole("button", { name: /الصياغة BAB/ }));
    expect(screen.getByText(/ابنِ قصة المنتج وفق الصياغة BAB/)).toBeTruthy();
    await submitDraft(secondUser);
    expect(mocks.mutate.mock.calls[0][0].settings.framework).toBe("BAB");
  });

  it("sends no angle when automatic and sends the chosen angle when manual", async () => {
    const autoUser = await reachSettings();
    await submitDraft(autoUser);
    expect(mocks.mutate.mock.calls[0][0].settings).not.toHaveProperty("angle");

    cleanup();
    vi.clearAllMocks();
    const manualUser = await reachSettings();
    await manualUser.selectOptions(
      screen.getByLabelText("اختر الزاوية"),
      "price_math"
    );
    expect(
      screen.getByText(/الزاوية: حساب السعر — تفكيك من مهارة السعر/)
    ).toBeTruthy();
    await manualUser.click(
      screen.getByRole("button", { name: /السبيكة AIDA/ })
    );
    await submitDraft(manualUser);
    expect(mocks.mutate.mock.calls[0][0].settings.angle).toBe("price_math");
  });
});
