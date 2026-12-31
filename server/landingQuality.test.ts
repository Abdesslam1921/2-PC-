import { describe, expect, it } from "vitest";
import { evaluateLandingPage } from "./landingQuality";

const product = {
  price: "2500.00",
  compareAtPrice: "3000.00",
  variants: [{ color: "M", size: null, price: "2500.00" }],
  bundles: [],
};

function page(overrides: Record<string, unknown> = {}) {
  return {
    id: 81,
    status: "ready",
    productId: 7,
    framework: "AIDA",
    pageLength: "short",
    settingsJson: JSON.stringify({ delivery: "free", payment: "cod" }),
    sections: [
      {
        id: 1,
        frameworkStage: "attention",
        sectionType: "hero",
        headline: "عنوان",
        body: "نص",
        ctaLabel: "ابدأ",
        microCommitmentJson: null,
      },
      {
        id: 2,
        frameworkStage: "interest",
        sectionType: "problem",
        headline: "عنوان",
        body: "نص",
        ctaLabel: "تفاصيل",
        microCommitmentJson: null,
      },
      {
        id: 3,
        frameworkStage: "desire",
        sectionType: "solution",
        headline: "عنوان",
        body: "نص",
        ctaLabel: "اكتشف",
        microCommitmentJson: null,
      },
      {
        id: 4,
        frameworkStage: "action",
        sectionType: "cta",
        headline: "عنوان",
        body: "نص",
        ctaLabel: "اطلب الآن",
        microCommitmentJson: JSON.stringify({
          question: "واش تحب المقاس؟",
          options: ["M", "L"],
          ctaLabel: "أكد الطلب",
        }),
      },
    ],
    assets: [1, 2, 3, 4].map(id => ({
      id,
      landingSectionId: id,
      kind: "composition",
      sourceUrl: `/img/${id}.png`,
    })),
    ...overrides,
  };
}

describe("evaluateLandingPage", () => {
  it("publishes a clean page", () => {
    const result = evaluateLandingPage({
      page: page(),
      product,
      bundles: [],
      settings: { delivery: "free" },
    });
    expect(result.decision).toBe("publish");
    expect(result.notes).toEqual([]);
  });

  it("stops publication when a price does not match product data", () => {
    const result = evaluateLandingPage({
      page: page({
        sections: [
          ...page().sections.slice(0, 1),
          {
            id: 2,
            frameworkStage: "interest",
            sectionType: "problem",
            headline: "عنوان",
            body: "السعر 4000 دج",
            ctaLabel: "تفاصيل",
            microCommitmentJson: null,
          },
          ...page().sections.slice(2),
        ],
      }),
      product,
      bundles: [],
      settings: { delivery: "free" },
    });
    expect(result.decision).toBe("stop");
    expect(result.notes.some(note => note.field === "price" && note.severity === "stop")).toBe(true);
  });

  it("stops publication for a forbidden phrase", () => {
    const result = evaluateLandingPage({
      page: page({
        sections: [
          ...page().sections.slice(0, 1),
          {
            id: 2,
            frameworkStage: "interest",
            sectionType: "problem",
            headline: "عنوان",
            body: "الأرخص",
            ctaLabel: "تفاصيل",
            microCommitmentJson: null,
          },
          ...page().sections.slice(2),
        ],
      }),
      product,
      bundles: [],
      settings: { delivery: "free" },
    });
    expect(result.decision).toBe("stop");
    expect(result.notes.some(note => note.field === "forbidden")).toBe(true);
  });

  it("asks for a fix when a required section field is missing", () => {
    const sections = page().sections.map(section =>
      section.id === 2 ? { ...section, ctaLabel: null } : section
    );
    const result = evaluateLandingPage({
      page: page({ sections }),
      product,
      bundles: [],
      settings: { delivery: "free" },
    });
    expect(result.decision).toBe("fix");
    expect(result.notes.some(note => note.sectionId === 2 && note.field === "ctaLabel")).toBe(true);
  });
});
