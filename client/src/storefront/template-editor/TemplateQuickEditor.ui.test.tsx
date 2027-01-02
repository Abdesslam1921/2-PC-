/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TemplateQuickEditorPage from "./TemplateQuickEditorPage";
import {
  DEFAULT_ATHLETIC_EDITORIAL_CONFIG,
  DEFAULT_TECH_SHOWCASE_CONFIG,
  DEFAULT_LUXURY_MINIMAL_CONFIG,
  DEFAULT_SHOWCASE_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";

const saveDraftMutateAsync = vi.fn();
const publishMutateAsync = vi.fn();
const rollbackMutateAsync = vi.fn();
const uploadMutateAsync = vi.fn();
const setLocation = vi.fn();
const invalidateManaged = vi.fn();

let mockDraftConfig: StorefrontConfig | null = null;
let mockDraftVersion = 3;

vi.mock("wouter", () => ({
  useLocation: () => ["/store/template-editor", setLocation],
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/imageUpload", () => ({
  prepareImageForUpload: vi.fn(async (file: File) => ({
    fileName: file.name,
    dataUrl: "data:image/webp;base64,ZmFrZQ==",
    originalBytes: 2048,
    outputBytes: 1024,
    width: 800,
    height: 600,
  })),
  uploadResultMessage: vi.fn(() => "تم ضغط الصورة"),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    stores: {
      active: {
        useQuery: () => ({ data: { name: "متجر الاختبار" }, isLoading: false }),
      },
    },
    storefront: {
      managed: {
        useQuery: () => ({
          data: mockDraftConfig
            ? { draft: { config: mockDraftConfig, version: mockDraftVersion } }
            : { draft: null },
          isLoading: false,
          refetch: vi.fn(async () => ({
            data: mockDraftConfig
              ? { draft: { config: mockDraftConfig, version: mockDraftVersion } }
              : { draft: null },
          })),
        }),
      },
      saveDraft: {
        useMutation: () => ({ mutateAsync: saveDraftMutateAsync }),
      },
      publish: {
        useMutation: () => ({ mutateAsync: publishMutateAsync }),
      },
      rollback: {
        useMutation: () => ({ mutateAsync: rollbackMutateAsync }),
      },
      uploadAsset: {
        useMutation: () => ({ mutateAsync: uploadMutateAsync }),
      },
    },
    useUtils: () => ({
      storefront: { managed: { invalidate: invalidateManaged } },
    }),
  },
}));

vi.mock("@/storefront/LuxuryMinimalStorefront", () => ({
  LuxuryMinimalStorefront: ({
    config,
    showDemo,
  }: {
    config: StorefrontConfig;
    showDemo?: boolean;
  }) => {
    const header = config.sections.find(s => s.type === "header");
    const promo = config.sections.find(s => s.type === "promo");
    return (
      <div data-testid="luxury-preview-stub">
        <div data-testid="luxury-preview-demo">{showDemo ? "ON" : "OFF"}</div>
        <div data-testid="luxury-preview-cart">
          {header?.settings?.showCart === false ? "OFF" : "ON"}
        </div>
        <div data-testid="luxury-preview-promo">
          {promo?.enabled
            ? `${String(promo.settings.title ?? "")}|${String(promo.settings.imageUrl ?? "")}`
            : "HIDDEN"}
        </div>
      </div>
    );
  },
}));

vi.mock("@/storefront/AthleticEditorialStorefront", () => ({
  AthleticEditorialStorefront: ({
    config,
    showDemo,
  }: {
    config: StorefrontConfig;
    showDemo?: boolean;
  }) => {
    const header = config.sections.find(s => s.type === "header");
    const promo = config.sections.find(s => s.type === "promo");
    return (
      <div data-testid="athletic-preview-stub">
        <div data-testid="athletic-preview-demo">{showDemo ? "ON" : "OFF"}</div>
        <div data-testid="athletic-preview-cart">
          {header?.settings?.showCart === false ? "OFF" : "ON"}
        </div>
        <div data-testid="athletic-preview-promo">
          {promo?.enabled
            ? `${String(promo.settings.title ?? "")}|${String(promo.settings.imageUrl ?? "")}`
            : "HIDDEN"}
        </div>
      </div>
    );
  },
}));

vi.mock("@/storefront/TechShowcaseStorefront", () => ({
  TechShowcaseStorefront: ({
    config,
    showDemo,
  }: {
    config: StorefrontConfig;
    showDemo?: boolean;
  }) => {
    const header = config.sections.find(s => s.type === "header");
    const promo = config.sections.find(s => s.type === "promo");
    return (
      <div data-testid="tech-preview-stub">
        <div data-testid="tech-preview-demo">{showDemo ? "ON" : "OFF"}</div>
        <div data-testid="tech-preview-cart">
          {header?.settings?.showCart === false ? "OFF" : "ON"}
        </div>
        <div data-testid="tech-preview-promo">
          {promo?.enabled
            ? `${String(promo.settings.title ?? "")}|${String(promo.settings.imageUrl ?? "")}`
            : "HIDDEN"}
        </div>
      </div>
    );
  },
}));

vi.mock("@/storefront/ShowcaseStorefront", () => ({
  ShowcaseStorefront: ({ config }: { config: StorefrontConfig }) => {
    const ordered = [...config.sections].sort((a, b) => a.order - b.order);
    const announcement = config.sections.find(s => s.type === "announcement");
    const hero = config.sections.find(s => s.type === "hero");
    const categories = config.sections.find(s => s.type === "categories");
    return (
      <div data-testid="showcase-preview-stub">
        <div data-testid="preview-announcement">
          {announcement?.enabled ? String(announcement.settings.text ?? "") : "HIDDEN"}
        </div>
        <div data-testid="preview-section-order">
          {ordered.map(s => `${s.id}:${s.enabled ? "on" : "off"}`).join(",")}
        </div>
        <div data-testid="preview-hero-slides">
          {(hero?.items ?? [])
            .map(i => `${i.name}|${i.imageUrl ?? ""}|${i.mobileImageUrl ?? ""}|${i.ctaLabel ?? ""}`)
            .join(";;")}
        </div>
        <div data-testid="preview-categories">
          {(categories?.items ?? []).map(c => `${c.name}|${c.imageUrl ?? ""}`).join(";;")}
        </div>
      </div>
    );
  },
}));

const cloneDefault = (): StorefrontConfig =>
  JSON.parse(JSON.stringify(DEFAULT_SHOWCASE_CONFIG)) as StorefrontConfig;

/** Query elements inside either the isolated mobile iframe portal or inline desktop preview. */
function previewDoc(): Document {
  const frame = screen.getByTestId("preview-frame");
  if (frame instanceof HTMLIFrameElement && frame.contentDocument) {
    return frame.contentDocument;
  }
  return document;
}
function getPreviewByTestId(id: string): HTMLElement {
  const el = previewDoc().querySelector(`[data-testid="${id}"]`);
  if (!el) throw new Error(`Missing preview testid: ${id}`);
  return el as HTMLElement;
}

describe("TemplateQuickEditorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDraftConfig = cloneDefault();
    mockDraftVersion = 3;
    saveDraftMutateAsync.mockResolvedValue({ conflict: false, version: 4 });
    publishMutateAsync.mockResolvedValue({ versionNumber: 5 });
    uploadMutateAsync.mockResolvedValue({
      url: "https://cdn.example.com/uploaded.webp",
      originalBytes: 2048,
      optimizedBytes: 1024,
    });
  });

  afterEach(cleanup);

  it("shows a friendly Arabic empty state when no draft exists", () => {
    mockDraftConfig = null;
    render(<TemplateQuickEditorPage />);
    expect(screen.getByText("لا توجد مسودة قالب مهيّأة بعد.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "العودة إلى القوالب" }));
    expect(setLocation).toHaveBeenCalledWith("/templates");
  });

  it("toggles announcement bar on/off and updates its text in draft preview only", () => {
    render(<TemplateQuickEditorPage />);
    expect(screen.getByTestId("preview-frame").tagName).toBe("IFRAME");
    expect(getPreviewByTestId("preview-announcement").textContent).toBe("HIDDEN");

    const toggle = screen.getByRole("switch", { name: "إظهار شريط الإعلان" });
    fireEvent.click(toggle);

    const textInput = screen.getByLabelText("نص الإعلان") as HTMLInputElement;
    fireEvent.change(textInput, { target: { value: "تخفيضات نهاية الموسم" } });

    expect(getPreviewByTestId("preview-announcement").textContent).toBe("تخفيضات نهاية الموسم");
    expect(screen.getByTestId("draft-status-pill").textContent).toBe("تغييرات غير محفوظة");
    expect(publishMutateAsync).not.toHaveBeenCalled();

    // Switching to desktop renders inline (not inside the 390px iframe)
    fireEvent.click(screen.getByRole("button", { name: "حاسوب (100%)" }));
    expect(screen.getByTestId("preview-frame").tagName).toBe("DIV");
    expect(getPreviewByTestId("preview-announcement").textContent).toBe("تخفيضات نهاية الموسم");
  });

  it("adds a hero slide and edits desktop/mobile images, title, and CTA label", () => {
    render(<TemplateQuickEditorPage />);
    fireEvent.click(screen.getByRole("button", { name: "إضافة شريحة" }));

    fireEvent.change(screen.getByLabelText("صورة الحاسوب (شريحة 3)"), {
      target: { value: "https://example.com/desk-3.webp" },
    });
    fireEvent.change(screen.getByLabelText("صورة الهاتف (شريحة 3)"), {
      target: { value: "https://example.com/mob-3.webp" },
    });
    fireEvent.change(screen.getByLabelText("عنوان شريحة 3"), {
      target: { value: "عرض الصيف" },
    });
    fireEvent.change(screen.getByLabelText("نص زر شريحة 3"), {
      target: { value: "اطلب الآن" },
    });

    expect(getPreviewByTestId("preview-hero-slides").textContent).toContain(
      "عرض الصيف|https://example.com/desk-3.webp|https://example.com/mob-3.webp|اطلب الآن"
    );
    expect(publishMutateAsync).not.toHaveBeenCalled();
  });

  it("reorders sections via up/down buttons and toggles visibility", () => {
    render(<TemplateQuickEditorPage />);
    const before = getPreviewByTestId("preview-section-order").textContent ?? "";
    expect(before.startsWith("announcement:off,header:on,hero:on")).toBe(true);

    // Move hero up past header
    fireEvent.click(screen.getByRole("button", { name: "تحريك Hero لأعلى" }));
    const afterMove = getPreviewByTestId("preview-section-order").textContent ?? "";
    expect(afterMove.startsWith("announcement:off,hero:on,header:on")).toBe(true);

    // Hide hero section
    fireEvent.click(screen.getByRole("switch", { name: "إخفاء Hero" }));
    const afterToggle = getPreviewByTestId("preview-section-order").textContent ?? "";
    expect(afterToggle.startsWith("announcement:off,hero:off,header:on")).toBe(true);
    expect(publishMutateAsync).not.toHaveBeenCalled();
  });

  it("adds a category item, edits its name/image URL, and supports Save Draft without publish", async () => {
    render(<TemplateQuickEditorPage />);
    fireEvent.click(screen.getByRole("button", { name: "إضافة فئة" }));

    fireEvent.change(screen.getByLabelText("اسم الفئة 1"), {
      target: { value: "ديكور منزلي" },
    });
    fireEvent.change(screen.getByLabelText("رابط صورة الفئة 1"), {
      target: { value: "https://example.com/decor.webp" },
    });

    expect(getPreviewByTestId("preview-categories").textContent).toBe(
      "ديكور منزلي|https://example.com/decor.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: "حفظ المسودة" }));
    await waitFor(() => expect(saveDraftMutateAsync).toHaveBeenCalledTimes(1));
    expect(publishMutateAsync).not.toHaveBeenCalled();

    // Only explicit Publish button triggers publishMutation
    fireEvent.click(screen.getByRole("button", { name: "نشر" }));
    await waitFor(() => expect(publishMutateAsync).toHaveBeenCalledTimes(1));
    expect(publishMutateAsync).toHaveBeenCalledWith({ expectedDraftVersion: 4 });
  });

  it("supports luxury-minimal with demo ON/OFF toggle, showCart toggle, and promo editing", async () => {
    mockDraftConfig = JSON.parse(
      JSON.stringify(DEFAULT_LUXURY_MINIMAL_CONFIG)
    ) as StorefrontConfig;
    render(<TemplateQuickEditorPage />);

    expect(getPreviewByTestId("luxury-preview-demo").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "المنتجات والمحتوى التجريبي في المعاينة" }));
    expect(getPreviewByTestId("luxury-preview-demo").textContent).toBe("OFF");

    expect(getPreviewByTestId("luxury-preview-cart").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "إظهار السلة وأزرار الإضافة للسلة" }));
    expect(getPreviewByTestId("luxury-preview-cart").textContent).toBe("OFF");

    fireEvent.change(screen.getByLabelText("رابط صورة القسم التحريري"), {
      target: { value: "https://example.com/promo-luxury.webp" },
    });
    expect(getPreviewByTestId("luxury-preview-promo").textContent).toContain(
      "https://example.com/promo-luxury.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: "حفظ المسودة" }));
    await waitFor(() => expect(saveDraftMutateAsync).toHaveBeenCalledTimes(1));
    const savedConfig = saveDraftMutateAsync.mock.calls[0][0].config as StorefrontConfig;
    const savedHeader = savedConfig.sections.find(s => s.type === "header");
    expect(savedHeader?.settings.previewDemo).toBe(false);
    expect(savedHeader?.settings.showCart).toBe(false);
    expect(publishMutateAsync).not.toHaveBeenCalled();
  });

  it("supports athletic-editorial with demo ON/OFF toggle, showCart toggle, and promo editing", async () => {
    mockDraftConfig = JSON.parse(
      JSON.stringify(DEFAULT_ATHLETIC_EDITORIAL_CONFIG)
    ) as StorefrontConfig;
    render(<TemplateQuickEditorPage />);

    expect(getPreviewByTestId("athletic-preview-demo").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "المنتجات والمحتوى التجريبي في المعاينة" }));
    expect(getPreviewByTestId("athletic-preview-demo").textContent).toBe("OFF");

    expect(getPreviewByTestId("athletic-preview-cart").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "إظهار السلة وأزرار الإضافة للسلة" }));
    expect(getPreviewByTestId("athletic-preview-cart").textContent).toBe("OFF");

    fireEvent.change(screen.getByLabelText("رابط صورة القسم التحريري"), {
      target: { value: "https://example.com/promo-athletic.webp" },
    });
    expect(getPreviewByTestId("athletic-preview-promo").textContent).toContain(
      "https://example.com/promo-athletic.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: "حفظ المسودة" }));
    await waitFor(() => expect(saveDraftMutateAsync).toHaveBeenCalledTimes(1));
    const savedConfig = saveDraftMutateAsync.mock.calls[0][0].config as StorefrontConfig;
    const savedHeader = savedConfig.sections.find(s => s.type === "header");
    expect(savedHeader?.settings.previewDemo).toBe(false);
    expect(savedHeader?.settings.showCart).toBe(false);
    expect(publishMutateAsync).not.toHaveBeenCalled();
  });

  it("supports tech-showcase with demo ON/OFF toggle, showCart toggle, and promo editing", async () => {
    mockDraftConfig = JSON.parse(
      JSON.stringify(DEFAULT_TECH_SHOWCASE_CONFIG)
    ) as StorefrontConfig;
    render(<TemplateQuickEditorPage />);

    expect(getPreviewByTestId("tech-preview-demo").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "المنتجات والمحتوى التجريبي في المعاينة" }));
    expect(getPreviewByTestId("tech-preview-demo").textContent).toBe("OFF");

    expect(getPreviewByTestId("tech-preview-cart").textContent).toBe("ON");
    fireEvent.click(screen.getByRole("switch", { name: "إظهار السلة وأزرار الإضافة للسلة" }));
    expect(getPreviewByTestId("tech-preview-cart").textContent).toBe("OFF");

    fireEvent.change(screen.getByLabelText("رابط صورة القسم التحريري"), {
      target: { value: "https://example.com/promo-tech.webp" },
    });
    expect(getPreviewByTestId("tech-preview-promo").textContent).toContain(
      "https://example.com/promo-tech.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: "حفظ المسودة" }));
    await waitFor(() => expect(saveDraftMutateAsync).toHaveBeenCalledTimes(1));
    const savedConfig = saveDraftMutateAsync.mock.calls[0][0].config as StorefrontConfig;
    const savedHeader = savedConfig.sections.find(s => s.type === "header");
    expect(savedHeader?.settings.previewDemo).toBe(false);
    expect(savedHeader?.settings.showCart).toBe(false);
    expect(publishMutateAsync).not.toHaveBeenCalled();
  });
});
