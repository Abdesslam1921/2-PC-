/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LandingPreview from "./LandingPreview";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  invalidate: vi.fn(),
  regenerate: vi.fn(),
  approve: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  page: null as any,
  quality: null as any,
  qualityError: false,
}));

const designSystemJson = JSON.stringify({
  primaryColor: "#A66A1F",
  secondaryColor: "#24130D",
  accentColor: "#E9C16A",
  backgroundTone: "دافئ",
  visualMood: "فاخر",
});

const assets = [
  {
    id: 1,
    landingSectionId: null,
    kind: "original_product",
    sourceUrl: "/manus-storage/product.png",
  },
  {
    id: 2,
    landingSectionId: 1,
    kind: "composition",
    sourceUrl: "/manus-storage/composition.png",
  },
];

function section(
  id: number,
  override: Record<string, unknown>
) {
  return {
    id,
    eyebrow: null,
    headline: `عنوان ${id}`,
    body: "وصف قصير",
    bulletsJson: JSON.stringify(["ثبات مميز"]),
    ctaLabel: id === 4 ? "اطلب الآن" : null,
    productImageUrl: "/manus-storage/product.png",
    microCommitmentJson: null,
    ...override,
  };
}

const legacyAidaPage = {
  id: 81,
  productId: 7,
  title: "عطر أصلي",
  framework: "AIDA",
  angle: null,
  awarenessLevel: null,
  pageLength: "short",
  designSystemJson,
  assets,
  sections: [
    section(1, {
      aidaStage: "attention",
      headline: "رائحة تترك أثرًا",
      ctaLabel: "اطلب الآن",
    }),
  ],
};

const pasPage = {
  id: 82,
  productId: 7,
  title: "حقيبة عملية",
  framework: "PAS",
  angle: "price_math",
  awarenessLevel: 4,
  pageLength: "short",
  designSystemJson,
  assets,
  sections: [
    section(1, { frameworkStage: "problem", headline: "المشكلة اليومية" }),
    section(2, { frameworkStage: "agitate", headline: "الألم اليومي" }),
    section(3, { frameworkStage: "solution", headline: "حل عملي" }),
    section(4, { frameworkStage: "action", headline: "اطلب الآن" }),
  ],
};

const babPage = {
  id: 83,
  productId: 7,
  title: "حقيبة عملية",
  framework: "BAB",
  angle: null,
  awarenessLevel: null,
  pageLength: "short",
  designSystemJson,
  assets,
  sections: [
    section(1, { frameworkStage: "before", headline: "قبل" }),
    section(2, { frameworkStage: "after", headline: "بعد" }),
    section(3, { frameworkStage: "bridge", headline: "الجسر" }),
    section(4, { frameworkStage: "action", headline: "اطلب الآن" }),
  ],
};

vi.mock("wouter", () => ({
  useLocation: () => ["/funnels/ai/preview/81", mocks.setLocation],
  useRoute: () => [true, { id: "81" }],
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      landings: {
        get: { invalidate: mocks.invalidate },
        list: { invalidate: mocks.invalidate },
      },
    }),
    landings: {
      get: { useQuery: () => ({ isLoading: false, data: mocks.page }) },
      qualityCheck: {
        useQuery: () => ({
          data: mocks.quality,
          isError: mocks.qualityError,
          isLoading: false,
        }),
      },
      regenerateScenes: {
        useMutation: () => ({ mutate: mocks.regenerate, isPending: false }),
      },
      approve: {
        useMutation: () => ({ mutate: mocks.approve, isPending: false }),
      },
    },
    products: {
      publicGet: {
        useQuery: () => ({
          data: {
            id: 7,
            title: "عطر أصلي",
            price: "3000.00",
            continueSelling: false,
            trackInventory: false,
            images: [],
            variants: [],
          },
        }),
      },
    },
    orders: {
      createCod: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
      },
    },
  },
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));

describe("LandingPreview", () => {
  beforeEach(() => {
  localStorage.setItem("ordream:locale", "ar");
    mocks.page = legacyAidaPage;
  });
  afterEach(() => cleanup());

  it("renders the private AIDA draft and reads the legacy aidaStage field", () => {
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    expect(screen.getByText("معاينة خاصة · غير محفوظة")).toBeTruthy();
    expect(screen.getByText("رائحة تترك أثرًا")).toBeTruthy();
    expect(
      screen.getByAltText("مشهد إعلاني مولد للمنتج").getAttribute("src")
    ).toBe("/manus-storage/composition.png");
    expect(screen.getByRole("button", { name: "اطلب الآن" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "اطلب الآن · الدفع عند الاستلام" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "اعتماد وحفظ الفانل" })
    ).toBeTruthy();
    expect(screen.getByText("انتباه")).toBeTruthy();
    expect(screen.getByTestId("landing-meta").textContent).toContain(
      "الإطار: السبيكة AIDA"
    );
  });

  it("shows a green publish decision and keeps the approve action enabled", () => {
    mocks.quality = {
      decision: "publish",
      checks: [],
      notes: [],
      summary: "فحوصات الكود ناجحة. النشر مسموح.",
    };
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    const decision = screen.getByTestId("qa-decision");
    expect(decision.getAttribute("data-quality")).toBe("publish");
    expect(decision.textContent).toContain("حكم العيار: تنشر");
    expect((screen.getByRole("button", { name: "اعتماد وحفظ الفانل" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows fix decisions with notes ordered by section and disables approve with a reason", () => {
    mocks.quality = {
      decision: "fix",
      checks: [],
      notes: [
        { sectionId: 3, field: "image", reason: "صورة ناقصة", severity: "fix" },
        { sectionId: 1, field: "ctaLabel", reason: "زر القسم فارغ", severity: "fix" },
      ],
      summary: "تصلح عند ملاحظتين محددة قبل النشر.",
    };
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    const decision = screen.getByTestId("qa-decision");
    expect(decision.getAttribute("data-quality")).toBe("fix");
    expect(decision.textContent).toContain("حكم العيار: تتصلح");
    const notes = screen.getAllByTestId("qa-note");
    expect(notes).toHaveLength(2);
    expect(notes[0].getAttribute("data-section-id")).toBe("1");
    expect(notes[1].getAttribute("data-section-id")).toBe("3");
    expect((screen.getByRole("button", { name: "اعتماد وحفظ الفانل" }) as HTMLButtonElement).disabled).toBe(true);
    expect(decision.textContent).toContain("يمنع الاعتماد والنشر");
  });

  it("shows stop decisions and disables approve with a visible reason", () => {
    mocks.quality = {
      decision: "stop",
      checks: [],
      notes: [
        { sectionId: 2, field: "price", reason: "الرقم 4000 دج لا يطابق البيانات.", severity: "stop" },
      ],
      summary: "توقف عند ملاحظة تمنع النشر.",
    };
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    const decision = screen.getByTestId("qa-decision");
    expect(decision.getAttribute("data-quality")).toBe("stop");
    expect(decision.textContent).toContain("حكم العيار: تتوقف");
    expect(decision.textContent).toContain("قسم 2");
    expect((screen.getByRole("button", { name: "اعتماد وحفظ الفانل" }) as HTMLButtonElement).disabled).toBe(true);
    expect(decision.textContent).toContain("الرقم 4000 دج");
  });

  it("renders normally without an invented decision when QA is unavailable", () => {
    mocks.quality = null;
    mocks.qualityError = true;
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    expect(screen.queryByTestId("qa-decision")).toBeNull();
    expect(screen.getByText(/الحكم غير متاح/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "اعتماد وحفظ الفانل" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows PAS stage names in Arabic with framework, angle, and awareness", () => {
    mocks.page = pasPage;
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    for (const label of ["مشكلة", "تعميق الألم", "الحل", "فعل"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    const meta = screen.getByTestId("landing-meta").textContent ?? "";
    expect(meta).toContain("المنجم PAS");
    expect(meta).toContain("الزاوية: حساب السعر");
    expect(meta).toContain("مستوى الوعي: 4");
  });

  it("shows BAB stage names in Arabic and hides absent angle and awareness", () => {
    mocks.page = babPage;
    render(<LanguageProvider><LandingPreview /></LanguageProvider>);
    for (const label of ["قبل", "بعد", "الجسر", "فعل"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThanOrEqual(1);
    }
    const meta = screen.getByTestId("landing-meta").textContent ?? "";
    expect(meta).toContain("الصياغة BAB");
    expect(meta).not.toContain("الزاوية:");
    expect(meta).not.toContain("مستوى الوعي:");
  });
});
