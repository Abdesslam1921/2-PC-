import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invokeLLM: vi.fn(),
  generateImage: vi.fn(),
}));

vi.mock("./_core/llm", () => ({ invokeLLM: mocks.invokeLLM }));
vi.mock("./_core/imageGeneration", () => ({
  generateImage: mocks.generateImage,
}));

import {
  generateLandingDraft,
  generateLandingScenes,
  getLandingSectionPlan,
  LANDING_FRAMEWORKS,
  validateLandingDraft,
  type LandingFramework,
  type LandingLength,
} from "./landingGeneration";

const expectedPlans: Record<
  LandingFramework,
  Record<LandingLength, string[]>
> = {
  AIDA: {
    short: [
      "hero/attention",
      "problem/interest",
      "solution/desire",
      "cta/action",
    ],
    medium: [
      "hero/attention",
      "problem/interest",
      "solution/desire",
      "proof/desire",
      "objection/desire",
      "cta/action",
    ],
    long: [
      "hero/attention",
      "problem/interest",
      "story/interest",
      "solution/desire",
      "proof/desire",
      "value/desire",
      "objection/desire",
      "cta/action",
    ],
  },
  PAS: {
    short: [
      "problem/problem",
      "agitate/agitate",
      "solution/solution",
      "cta/action",
    ],
    medium: [
      "problem/problem",
      "agitate/agitate",
      "failed_solutions/agitate",
      "solution/solution",
      "objection/solution",
      "cta/action",
    ],
    long: [
      "problem/problem",
      "agitate/agitate",
      "story/agitate",
      "solution/solution",
      "proof/solution",
      "value/solution",
      "objection/solution",
      "cta/action",
    ],
  },
  BAB: {
    short: ["before/before", "after/after", "bridge/bridge", "cta/action"],
    medium: [
      "before/before",
      "after/after",
      "failed_solutions/before",
      "bridge/bridge",
      "objection/bridge",
      "cta/action",
    ],
    long: [
      "before/before",
      "after/after",
      "story/after",
      "bridge/bridge",
      "proof/bridge",
      "value/bridge",
      "objection/bridge",
      "cta/action",
    ],
  },
};

function sectionsFor(framework: LandingFramework, length: LandingLength) {
  const plan = getLandingSectionPlan(framework, length);
  return plan.map((step, index) => ({
    frameworkStage: step.frameworkStage,
    sectionType: step.sectionType,
    eyebrow: index === 0 ? "عطر" : null,
    headline: `عنوان ${index + 1}`,
    body: "نص",
    bullets: [],
    ctaLabel: index === plan.length - 1 ? "اطلب الآن" : null,
    microCommitment:
      index === plan.length - 1
        ? { question: "واش تحب المقاس؟", options: ["M", "L"], ctaLabel: "أكد الطلب" }
        : null,
    visualBrief: "مشهد بصري يستعمل صورة المنتج الأصلية ويوضح علاقته بالزاوية",
  }));
}

function draftFor(
  framework: LandingFramework,
  length: LandingLength,
  overrides: Record<string, unknown> = {}
) {
  return {
    designSystem: {
      primaryColor: "#A66A1F",
      secondaryColor: "#24130D",
      accentColor: "#E9C16A",
      backgroundTone: "دافئ",
      visualMood: "فاخر",
    },
    angle: "result",
    awarenessLevel: 3,
    sections: sectionsFor(framework, length),
    ...overrides,
  };
}

const product = {
  title: "عطر أصلي",
  description: "رائحة دافئة",
  productType: "عطور",
  collectionName: null,
  price: "2500.00",
  compareAtPrice: "3000.00",
  images: [
    {
      url: "https://example.com/product.png",
      storageKey: "product.png",
      altText: null,
    },
  ],
  variants: [],
};

describe("landing framework plans", () => {
  for (const framework of LANDING_FRAMEWORKS) {
    for (const length of ["short", "medium", "long"] as const) {
      it(`${framework} ${length} matches the required count, stages, and order`, () => {
        const plan = getLandingSectionPlan(framework, length);
        expect(plan.map(step => `${step.sectionType}/${step.frameworkStage}`)).toEqual(
          expectedPlans[framework][length]
        );
        expect(plan).toHaveLength(
          length === "short" ? 4 : length === "medium" ? 6 : 8
        );
      });
    }
  }
});

describe("validateLandingDraft", () => {
  it("accepts the exact plan and keeps microCommitment only on the last section", () => {
    const sections = sectionsFor("PAS", "short");
    sections[0].microCommitment = {
      question: "خيار زائد",
      options: ["نعم", "لا"],
      ctaLabel: "زر",
    } as never;
    const result = validateLandingDraft(
      draftFor("PAS", "short", { sections }),
      { framework: "PAS", length: "short" }
    );
    expect(result.sections).toHaveLength(4);
    expect(result.sections[0].microCommitment).toBeNull();
    expect(result.sections[3].microCommitment).toEqual({
      question: "واش تحب المقاس؟",
      options: ["M", "L"],
      ctaLabel: "أكد الطلب",
    });
  });

  it("rejects a foreign stage from another framework", () => {
    const sections = sectionsFor("PAS", "short");
    sections[0] = {
      ...sections[0],
      frameworkStage: "attention" as never,
    };
    expect(() =>
      validateLandingDraft(draftFor("PAS", "short", { sections }), {
        framework: "PAS",
        length: "short",
      })
    ).toThrow("مرحلة القسم لا تطابق إطار العمل المختار");
  });

  it("rejects mixed section order even when stages are valid", () => {
    const sections = sectionsFor("BAB", "short");
    const swapped = [sections[1], sections[0], sections[2], sections[3]];
    expect(() =>
      validateLandingDraft(draftFor("BAB", "short", { sections: swapped }), {
        framework: "BAB",
        length: "short",
      })
    ).toThrow("مرحلة القسم لا تطابق إطار العمل المختار");
    const wrongTypes = sectionsFor("BAB", "short");
    wrongTypes[1] = { ...wrongTypes[1], sectionType: "before" };
    expect(() =>
      validateLandingDraft(
        draftFor("BAB", "short", { sections: wrongTypes }),
        { framework: "BAB", length: "short" }
      )
    ).toThrow("نوع القسم أو ترتيب الأقسام لا يطابق");
  });

  it("rejects an unknown angle or a model angle that contradicts the merchant choice", () => {
    expect(() =>
      validateLandingDraft(draftFor("AIDA", "short", { angle: "unknown" }), {
        framework: "AIDA",
        length: "short",
      })
    ).toThrow("الزاوية المرجعة غير معروفة");
    expect(() =>
      validateLandingDraft(draftFor("AIDA", "short", { angle: "result" }), {
        framework: "AIDA",
        length: "short",
        requestedAngle: "price_math",
      })
    ).toThrow("لم يلتزم التوليد بالزاوية التي اختارها التاجر");
  });

  it("rejects an invalid awareness level", () => {
    for (const awarenessLevel of [0, 6, 2.5]) {
      expect(() =>
        validateLandingDraft(
          draftFor("AIDA", "short", { awarenessLevel }),
          { framework: "AIDA", length: "short" }
        )
      ).toThrow("مستوى الوعي المرجّع غير صالح");
    }
  });

  it("keeps the original AIDA protection and count validations", () => {
    const sections = sectionsFor("AIDA", "short");
    sections[0] = { ...sections[0], visualBrief: "خلفية فقط" };
    expect(() =>
      validateLandingDraft(draftFor("AIDA", "short", { sections }), {
        framework: "AIDA",
        length: "short",
      })
    ).toThrow("لم يلتزم التوليد بحماية المنتج الأصلي");
    expect(() =>
      validateLandingDraft(
        draftFor("AIDA", "short", { sections: sectionsFor("AIDA", "short").slice(0, 3) }),
        { framework: "AIDA", length: "short" }
      )
    ).toThrow("لم يطابق التوليد عدد الأقسام المطلوب");
  });
});

describe("generateLandingDraft framework, angle, and awareness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function mockLLM(draft: unknown) {
    mocks.invokeLLM.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(draft) } }],
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 1, completion_tokens: 1 },
    });
  }

  it("uses PAS and keeps the merchant-selected angle unchanged", async () => {
    mockLLM(draftFor("PAS", "medium", { angle: "price_math" }));
    const result = await generateLandingDraft({
      product,
      length: "medium",
      locale: "dz-ar",
      framework: "PAS",
      angle: "price_math",
    });
    expect(result.draft.angle).toBe("price_math");
    expect(result.draft.awarenessLevel).toBe(3);
    expect(result.draft.sections.map(section => section.frameworkStage)).toEqual([
      "problem",
      "agitate",
      "agitate",
      "solution",
      "solution",
      "action",
    ]);
    const call = mocks.invokeLLM.mock.calls[0][0];
    const userText = call.messages[1].content[0].text as string;
    expect(call.feature).toBe("landing_ai");
    expect(userText).toContain("PAS");
    expect(userText).toContain("price_math");
    expect(userText).toContain("3. failed_solutions/agitate");
  });

  it("rejects a model angle that differs from the merchant-selected angle", async () => {
    mockLLM(draftFor("AIDA", "short", { angle: "result" }));
    await expect(
      generateLandingDraft({
        product,
        length: "short",
        locale: "dz-ar",
        framework: "AIDA",
        angle: "price_math",
      })
    ).rejects.toThrow("لم يلتزم التوليد بالزاوية التي اختارها التاجر");
  });

  it("persists the model-selected angle when no angle was requested", async () => {
    mockLLM(draftFor("BAB", "long", { angle: "sensation", awarenessLevel: 5 }));
    const result = await generateLandingDraft({
      product,
      length: "long",
      locale: "dz-ar",
      framework: "BAB",
    });
    expect(result.draft.angle).toBe("sensation");
    expect(result.draft.awarenessLevel).toBe(5);
    const call = mocks.invokeLLM.mock.calls[0][0];
    const userText = call.messages[1].content[0].text as string;
    expect(userText).toContain("BAB");
    expect(userText).toContain("تلقائية");
  });

  it("locks the product and scene consistency in every generated scene prompt", async () => {
    mocks.generateImage.mockResolvedValue({ url: "data:image/png;base64,xx" });
    const sections = [
      {
        frameworkStage: "attention" as const,
        sectionType: "hero",
        eyebrow: null,
        headline: "عنوان",
        body: "نص",
        bullets: [],
        ctaLabel: "اطلب الآن",
        visualBrief: "مشهد",
      },
      {
        frameworkStage: "problem" as const,
        sectionType: "problem",
        eyebrow: null,
        headline: "عنوان",
        body: "نص",
        bullets: [],
        ctaLabel: null,
        visualBrief: "مشهد",
      },
    ];
    const scenes = await generateLandingScenes({
      referenceImageUrl: "https://example.com/product.png",
      sections,
      designSystem: {
        primaryColor: "#A66A1F",
        secondaryColor: "#24130D",
        accentColor: "#E9C16A",
        backgroundTone: "دافئ",
        visualMood: "فاخر",
      },
      storeId: 1,
    });
    expect(scenes).toHaveLength(2);
    for (const scene of scenes) {
      expect(scene.prompt).toContain("Preserve exactly the recognizable product form");
      expect(scene.prompt).toContain("never redraw, restyle, rewrap");
      expect(scene.prompt).toContain("Generate NO text");
      expect(scene.prompt).toContain("NO prices");
      expect(scene.prompt).toContain("invent faces");
      expect(scene.prompt).toContain("same palette, lighting, and mood");
      expect(scene.prompt).toContain("varying the camera angle and context");
      expect(scene.prompt).toContain("vertical composition");
      expect(scene.prompt).toContain("do not imply a location, outcome, quantity, or size");
    }
  });

  it("changes the scene direction by problem, proof, and offer service", async () => {
    mocks.generateImage.mockResolvedValue({ url: "data:image/png;base64,xx" });
    const sections = [
      {
        frameworkStage: "problem" as const,
        sectionType: "problem",
        eyebrow: null,
        headline: "problem",
        body: "n",
        bullets: [],
        ctaLabel: null,
        visualBrief: "brief",
      },
      {
        frameworkStage: "desire" as const,
        sectionType: "proof",
        eyebrow: null,
        headline: "proof",
        body: "n",
        bullets: [],
        ctaLabel: null,
        visualBrief: "brief",
      },
      {
        frameworkStage: "action" as const,
        sectionType: "offer",
        eyebrow: null,
        headline: "offer",
        body: "n",
        bullets: [],
        ctaLabel: "buy",
        visualBrief: "brief",
      },
    ];
    const scenes = await generateLandingScenes({
      referenceImageUrl: "https://example.com/product.png",
      sections,
      designSystem: {
        primaryColor: "#A66A1F",
        secondaryColor: "#24130D",
        accentColor: "#E9C16A",
        backgroundTone: "دافئ",
        visualMood: "فاخر",
      },
      storeId: 1,
    });
    const prompts = scenes.map(scene => scene.prompt);
    expect(new Set(prompts).size).toBe(3);
    expect(prompts[0]).toContain("Scene service: Problem (مشكلة)");
    expect(prompts[1]).toContain("Scene service: Proof & comparison (إثبات ومقارنة)");
    expect(prompts[2]).toContain("Scene service: Price & offer (سعر وعرض)");
    expect(prompts[0]).not.toBe(prompts[1]);
    expect(prompts[1]).not.toBe(prompts[2]);
  });

  it("keeps the legacy AIDA short output behavior unchanged", async () => {
    mockLLM(draftFor("AIDA", "short"));
    const result = await generateLandingDraft({
      product,
      length: "short",
      locale: "dz-ar",
    });
    expect(
      result.draft.sections.map(section => ({
        stage: section.frameworkStage,
        type: section.sectionType,
      }))
    ).toEqual([
      { stage: "attention", type: "hero" },
      { stage: "interest", type: "problem" },
      { stage: "desire", type: "solution" },
      { stage: "action", type: "cta" },
    ]);
    expect(result.draft.sections[0].microCommitment).toBeNull();
    expect(result.draft.sections[3].microCommitment).not.toBeNull();
    expect(result.draft.angle).toBe("result");
  });
});
