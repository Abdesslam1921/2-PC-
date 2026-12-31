import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  getStoreProductById: vi.fn(),
  createLandingGeneration: vi.fn(),
  completeLandingGeneration: vi.fn(),
  discardLandingGeneration: vi.fn(),
  approveLandingPage: vi.fn(),
  getLandingPageForOwner: vi.fn(),
  listLandingPagesForOwner: vi.fn(),
  replaceLandingScenes: vi.fn(),
  listOffersWithDetails: vi.fn(async () => []),
  getLandingSectionPlan: vi.fn(),
  generateLandingDraft: vi.fn(),
  generateLandingScenes: vi.fn(),
}));

vi.mock("../db", () => ({
  getStoreProductById: mocks.getStoreProductById,
  createLandingGeneration: mocks.createLandingGeneration,
  completeLandingGeneration: mocks.completeLandingGeneration,
  discardLandingGeneration: mocks.discardLandingGeneration,
  approveLandingPage: mocks.approveLandingPage,
  getLandingPageForOwner: mocks.getLandingPageForOwner,
  listLandingPagesForOwner: mocks.listLandingPagesForOwner,
  replaceLandingScenes: mocks.replaceLandingScenes,
  listOffersWithDetails: mocks.listOffersWithDetails,
  getLandingSectionPlan: mocks.getLandingSectionPlan,
}));
vi.mock("../landingGeneration", () => ({
  generateLandingDraft: mocks.generateLandingDraft,
  generateLandingScenes: mocks.generateLandingScenes,
  getLandingSectionPlan: mocks.getLandingSectionPlan,
  LANDING_FRAMEWORKS: ["AIDA", "PAS", "BAB"],
  LANDING_ANGLES: [
    "result",
    "visual_proof",
    "mistake_discovery",
    "comparison",
    "objection",
    "story_scene",
    "maker_trust",
    "sensation",
    "price_math",
    "direct_offer",
    "value_anatomy",
    "bundle",
  ],
}));

import { appRouter } from "../routers";

function context(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "store-owner",
      email: "owner@example.com",
      name: "Store Owner",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    store: {
      id: 7,
      ownerId: 42,
      name: "متجر",
      slug: "store",
      language: "dz-ar",
      templateId: null,
      aiStyleConfig: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    storeId: 7,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const product = {
  id: 7,
  title: "عطر أصلي",
  description: "رائحة دافئة",
  productType: "عطور",
  collectionName: null,
  price: "2500.00",
  compareAtPrice: "3000.00",
  images: [
    {
      id: 1,
      url: "/manus-storage/product.png",
      storageKey: "product.png",
      altText: "العطر",
    },
  ],
  variants: [
    { id: 4, color: "ذهبي", size: null, price: "2500.00", available: true },
  ],
};
const draft = {
  designSystem: {
    primaryColor: "#A66A1F",
    secondaryColor: "#24130D",
    accentColor: "#E9C16A",
    backgroundTone: "دافئ",
    visualMood: "فاخر",
  },
  angle: "result" as const,
  awarenessLevel: 3 as const,
  sections: [
    {
      frameworkStage: "attention" as const,
      sectionType: "hero",
      eyebrow: "عطر",
      headline: "رائحة تترك أثرًا",
      body: "وصف",
      bullets: [],
      ctaLabel: "اطلب الآن",
      visualBrief: "بيئة دافئة، ضع صورة المنتج الأصلية دون تغيير",
    },
    {
      frameworkStage: "interest" as const,
      sectionType: "problem",
      eyebrow: null,
      headline: "حضورك يتكلم",
      body: "وصف",
      bullets: [],
      ctaLabel: null,
      visualBrief: "خلفية ناعمة، ضع صورة المنتج الأصلية دون تغيير",
    },
    {
      frameworkStage: "desire" as const,
      sectionType: "solution",
      eyebrow: null,
      headline: "حل فاخر",
      body: "وصف",
      bullets: ["ثبات"],
      ctaLabel: null,
      visualBrief: "إضاءة ذهبية، ضع صورة المنتج الأصلية دون تغيير",
    },
    {
      frameworkStage: "action" as const,
      sectionType: "cta",
      eyebrow: null,
      headline: "اطلب الآن",
      body: "وصف",
      bullets: [],
      ctaLabel: "اطلب الآن",
      visualBrief: "تكوين التحويل، ضع صورة المنتج الأصلية دون تغيير",
    },
  ],
};

describe("landings.createAiDraft", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("AI_FEATURES_ENABLED", "true");
    mocks.getStoreProductById.mockResolvedValue(product);
    mocks.createLandingGeneration.mockResolvedValue(81);
    mocks.generateLandingDraft.mockResolvedValue({
      draft,
      model: "gemini-3-flash-preview",
      referenceImageUrl: "https://signed.example/product.png",
    });
    mocks.generateLandingScenes.mockResolvedValue(
      draft.sections.map((section, position) => ({
        position,
        url: `https://generated.example/${position}.png`,
        prompt: section.visualBrief,
      }))
    );
    mocks.completeLandingGeneration.mockResolvedValue({
      id: 81,
      status: "ready",
      sections: draft.sections,
    });
    mocks.discardLandingGeneration.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is blocked by the AI kill switch before touching generation", async () => {
    vi.stubEnv("AI_FEATURES_ENABLED", "false");
    const caller = appRouter.createCaller(context());
    await expect(
      caller.landings.createAiDraft({
        productId: 7,
        pageLength: "short",
        settings: {},
      })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.createLandingGeneration).not.toHaveBeenCalled();
    expect(mocks.generateLandingDraft).not.toHaveBeenCalled();
  });

  it("generates and persists an AIDA draft from the owner's real product", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.landings.createAiDraft({
      productId: 7,
      pageLength: "short",
      locale: "dz-ar",
      notes: "الدفع عند الاستلام",
      settings: { slug: "attar-asli", delivery: "500", payment: "cod" },
    });

    expect(mocks.getStoreProductById).toHaveBeenCalledWith(7, 7);
    expect(mocks.createLandingGeneration).toHaveBeenCalledWith(
      7,
      product,
      expect.objectContaining({
        pageLength: "short",
        framework: "AIDA",
        angle: null,
      })
    );
    expect(mocks.generateLandingDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        product: expect.objectContaining({ title: "عطر أصلي" }),
        length: "short",
        framework: "AIDA",
        angle: null,
      })
    );
    expect(mocks.generateLandingScenes).toHaveBeenCalledWith(
      expect.objectContaining({
        referenceImageUrl: "https://signed.example/product.png",
        sections: draft.sections,
      })
    );
    expect(mocks.completeLandingGeneration).toHaveBeenCalledWith(
      7,
      81,
      draft.designSystem,
      draft.sections,
      expect.any(Array),
      "/manus-storage/product.png",
      { angle: "result", awarenessLevel: 3 }
    );
    expect(result).toMatchObject({ id: 81, status: "ready" });
  });

  it("rejects a product without its original image before creating a draft", async () => {
    mocks.getStoreProductById.mockResolvedValue({ ...product, images: [] });
    const caller = appRouter.createCaller(context());
    await expect(
      caller.landings.createAiDraft({
        productId: 7,
        pageLength: "short",
        locale: "dz-ar",
        settings: { slug: "sans-image", delivery: "", payment: "cod" },
      })
    ).rejects.toMatchObject({
      message: "أضف صورة أصلية واحدة على الأقل للمنتج قبل التوليد.",
    });
    expect(mocks.createLandingGeneration).not.toHaveBeenCalled();
  });

  it("creates an automatic slug when optional landing settings are omitted", async () => {
    const caller = appRouter.createCaller(context());
    await caller.landings.createAiDraft({
      productId: 7,
      pageLength: "short",
      locale: "dz-ar",
      settings: { payment: "cod" },
    });
    expect(mocks.createLandingGeneration).toHaveBeenCalledWith(
      7,
      product,
      expect.objectContaining({
        settings: expect.objectContaining({
          slug: expect.stringMatching(/^landing-7-/),
          delivery: "",
        }),
      })
    );
  });

  it("lists only the authenticated owner's saved landing pages", async () => {
    mocks.listLandingPagesForOwner.mockResolvedValue([
      { id: 81, title: "عطر أصلي", status: "ready" },
    ]);
    const caller = appRouter.createCaller(context());
    await expect(caller.landings.list()).resolves.toEqual([
      { id: 81, title: "عطر أصلي", status: "ready" },
    ]);
    expect(mocks.listLandingPagesForOwner).toHaveBeenCalledWith(7);
  });

  it("discards an unapproved draft and returns a friendly message when image generation is exhausted", async () => {
    mocks.generateLandingScenes.mockRejectedValue(
      new Error(
        'Image generation request failed (400 Bad Request): {"code":"failed_precondition","message":"your account has hit a usage exhausted"}'
      )
    );
    const caller = appRouter.createCaller(context());
    await expect(
      caller.landings.createAiDraft({
        productId: 7,
        pageLength: "short",
        locale: "dz-ar",
        settings: { payment: "cod" },
      })
    ).rejects.toMatchObject({
      message:
        "تم بلوغ الحد المتاح لتوليد الصور حاليًا. لم تُحفظ هذه المسودة؛ أعد المحاولة عند توفر التوليد.",
    });
    expect(mocks.discardLandingGeneration).toHaveBeenCalledWith(7, 81);
  });

  it("approves a ready draft before it appears in the owner's history", async () => {
    mocks.getLandingSectionPlan.mockImplementation(() => [
      { sectionType: "hero", frameworkStage: "attention" },
      { sectionType: "problem", frameworkStage: "interest" },
      { sectionType: "solution", frameworkStage: "desire" },
      { sectionType: "cta", frameworkStage: "action" },
    ]);

    mocks.getStoreProductById.mockResolvedValueOnce({
      id: 7,
      price: "2500.00",
      compareAtPrice: "3000.00",
      variants: [{ color: "M", size: null, price: "2500.00" }],
      bundles: [],
    });
    mocks.getLandingPageForOwner.mockResolvedValueOnce({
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
          bulletsJson: "[]",
          ctaLabel: "ابدأ",
          microCommitmentJson: null,
        },
        {
          id: 2,
          frameworkStage: "interest",
          sectionType: "problem",
          headline: "عنوان",
          body: "نص",
          bulletsJson: "[]",
          ctaLabel: "تفاصيل",
          microCommitmentJson: null,
        },
        {
          id: 3,
          frameworkStage: "desire",
          sectionType: "solution",
          headline: "عنوان",
          body: "نص",
          bulletsJson: "[]",
          ctaLabel: "اكتشف",
          microCommitmentJson: null,
        },
        {
          id: 4,
          frameworkStage: "action",
          sectionType: "cta",
          headline: "عنوان",
          body: "نص",
          bulletsJson: "[]",
          ctaLabel: "اطلب الآن",
          microCommitmentJson: JSON.stringify({
            question: "واش تحب المقاس؟",
            options: ["M", "L"],
            ctaLabel: "أكد الطلب",
          }),
        },
      ],
      assets: [
        { id: 1, landingSectionId: 1, kind: "composition", sourceUrl: "/img/1.png" },
        { id: 2, landingSectionId: 2, kind: "composition", sourceUrl: "/img/2.png" },
        { id: 3, landingSectionId: 3, kind: "composition", sourceUrl: "/img/3.png" },
        { id: 4, landingSectionId: 4, kind: "composition", sourceUrl: "/img/4.png" },
      ],
    });
    mocks.approveLandingPage.mockResolvedValue({
      id: 81,
      status: "ready",
      approvedAt: new Date(),
    });
    const caller = appRouter.createCaller(context());
    await expect(caller.landings.approve({ id: 81 })).resolves.toMatchObject({
      id: 81,
      approvedAt: expect.any(Date),
    });
    expect(mocks.approveLandingPage).toHaveBeenCalledWith(7, 81);
  });

  it("passes a merchant-selected angle and saves it exactly", async () => {
    mocks.generateLandingDraft.mockResolvedValue({
      draft: { ...draft, angle: "price_math" as const, awarenessLevel: 4 as const },
      model: "gemini-3-flash-preview",
      referenceImageUrl: "https://signed.example/product.png",
    });
    const caller = appRouter.createCaller(context());
    await caller.landings.createAiDraft({
      productId: 7,
      pageLength: "short",
      locale: "dz-ar",
      settings: {
        payment: "cod",
        framework: "PAS",
        angle: "price_math",
      },
    });
    expect(mocks.createLandingGeneration).toHaveBeenCalledWith(
      7,
      product,
      expect.objectContaining({ framework: "PAS", angle: "price_math" })
    );
    expect(mocks.generateLandingDraft).toHaveBeenCalledWith(
      expect.objectContaining({ framework: "PAS", angle: "price_math" })
    );
    expect(mocks.completeLandingGeneration).toHaveBeenCalledWith(
      7,
      81,
      draft.designSystem,
      draft.sections,
      expect.any(Array),
      "/manus-storage/product.png",
      { angle: "price_math", awarenessLevel: 4 }
    );
  });

  it("saves the model-selected angle when the merchant leaves it automatic", async () => {
    mocks.generateLandingDraft.mockResolvedValue({
      draft: { ...draft, angle: "visual_proof" as const, awarenessLevel: 2 as const },
      model: "gemini-3-flash-preview",
      referenceImageUrl: "https://signed.example/product.png",
    });
    const caller = appRouter.createCaller(context());
    await caller.landings.createAiDraft({
      productId: 7,
      pageLength: "short",
      locale: "dz-ar",
      settings: { payment: "cod", framework: "BAB" },
    });
    expect(mocks.createLandingGeneration).toHaveBeenCalledWith(
      7,
      product,
      expect.objectContaining({ framework: "BAB", angle: null })
    );
    expect(mocks.generateLandingDraft).toHaveBeenCalledWith(
      expect.objectContaining({ framework: "BAB", angle: null })
    );
    expect(mocks.completeLandingGeneration).toHaveBeenCalledWith(
      7,
      81,
      draft.designSystem,
      draft.sections,
      expect.any(Array),
      "/manus-storage/product.png",
      { angle: "visual_proof", awarenessLevel: 2 }
    );
  });
});
