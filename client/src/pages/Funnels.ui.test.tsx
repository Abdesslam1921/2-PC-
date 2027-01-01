/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Funnels from "./Funnels";

type PageRow = {
  id: number;
  title: string;
  slug: string;
  framework: string;
  angle?: string | null;
  awarenessLevel?: number | null;
  pageLength: string;
  status: string;
  createdAt: Date;
};

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  path: "/funnels",
  open: vi.fn(),
  pages: [] as PageRow[],
}));

vi.stubGlobal("open", mocks.open);

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));
vi.mock("wouter", () => ({
  useLocation: () => [mocks.path, mocks.setLocation],
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    landings: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: mocks.pages,
        }),
      },
    },
  },
}));

const pasPage: PageRow = {
  id: 81,
  title: "حقيبة عملية",
  slug: "sac-pratique",
  framework: "PAS",
  angle: "price_math",
  awarenessLevel: 4,
  pageLength: "short",
  status: "ready",
  createdAt: new Date("2026-08-26"),
};

const legacyAidaPage: PageRow = {
  id: 82,
  title: "عطر أصلي",
  slug: "attar-asli",
  framework: "AIDA",
  angle: null,
  awarenessLevel: null,
  pageLength: "short",
  status: "ready",
  createdAt: new Date("2026-08-27"),
};

describe("Funnels", () => {
  beforeEach(() => {
  localStorage.setItem("ordream:locale", "ar");
    vi.clearAllMocks();
    mocks.path = "/funnels";
    mocks.pages = [pasPage];
  });
  afterEach(() => cleanup());

  it("shows the saved funnel history and opens the preview", async () => {
    const user = userEvent.setup();
    render(<LanguageProvider><Funnels /></LanguageProvider>);
    expect(screen.getByText("سجل الفانلات")).toBeTruthy();
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    expect(screen.getByText(/المنجم PAS/)).toBeTruthy();
    expect(screen.getByText(/الزاوية: حساب السعر/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "معاينة" }));
    expect(mocks.open).toHaveBeenCalledWith(
      "/funnels/ai/preview/81",
      "_blank",
      "noopener,noreferrer"
    );
    await user.click(screen.getByRole("button", { name: "إنشاء فانل" }));
    expect(mocks.setLocation).toHaveBeenCalledWith("/funnels/create");
  });

  it("shows an old AIDA page without an angle without breaking", () => {
    mocks.pages = [legacyAidaPage];
    render(<LanguageProvider><Funnels /></LanguageProvider>);
    expect(screen.getByText("عطر أصلي")).toBeTruthy();
    expect(screen.getByText(/السبيكة AIDA/)).toBeTruthy();
    expect(screen.queryByText(/الزاوية:/)).toBeNull();
  });

  it("opens the appropriate setup path from the create funnel screen", async () => {
    mocks.path = "/funnels/create";
    const user = userEvent.setup();
    render(<LanguageProvider><Funnels /></LanguageProvider>);
    const startButtons = screen.getAllByRole("button", { name: "ابدأ الآن" });
    await user.click(startButtons[0]);
    expect(mocks.setLocation).toHaveBeenCalledWith("/funnels/ai");
    await user.click(startButtons[1]);
    expect(mocks.setLocation).toHaveBeenCalledWith("/funnels/import");
  });

  it("hides AI funnel options and A/B testing when AI is disabled", async () => {
    const meta = document.createElement("meta");
    meta.name = "app-ai-features";
    meta.content = "disabled";
    document.head.appendChild(meta);
    try {
      mocks.path = "/funnels/create";
      const user = userEvent.setup();
      render(<LanguageProvider><Funnels /></LanguageProvider>);
      expect(screen.queryByText("فانل بالذكاء الاصطناعي")).toBeNull();
      expect(
        screen.queryByText("اختبار A/B بالذكاء الاصطناعي")
      ).toBeNull();
      const startButtons = screen.getAllByRole("button", { name: "ابدأ الآن" });
      expect(startButtons).toHaveLength(1);
      await user.click(startButtons[0]);
      expect(mocks.setLocation).toHaveBeenCalledWith("/funnels/import");
    } finally {
      meta.remove();
    }
  });
});
