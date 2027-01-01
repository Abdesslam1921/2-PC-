/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StoreEditorPage from "./StoreEditorPage";
import {
  DEFAULT_MODERN_CONFIG,
  DEFAULT_SHOWCASE_CONFIG,
  ensureOffersSection,
  validateStorefrontConfig,
  validateStoredStorefrontConfig,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";

const setLocation = vi.fn();
const saveDraftMutateAsync = vi.fn();
const publishMutateAsync = vi.fn();
const rollbackMutateAsync = vi.fn();
const uploadMutateAsync = vi.fn();
const invalidateManaged = vi.fn();

let mockDraftConfig: StorefrontConfig | null = null;
let mockDraftVersion = 7;

vi.mock("wouter", () => ({
  useLocation: () => ["/store/editor", setLocation],
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    stores: {
      active: {
        useQuery: () => ({ data: { name: "متجر النخبة" }, isLoading: false }),
      },
    },
    storefront: {
      managed: {
        useQuery: () => ({
          data: mockDraftConfig
            ? {
                draft: { config: mockDraftConfig, version: mockDraftVersion },
                published: null,
                publishedHealth: null,
              }
            : { draft: null, published: null, publishedHealth: null },
          isLoading: false,
          refetch: vi.fn(async () => ({
            data: mockDraftConfig
              ? { draft: { config: mockDraftConfig, version: mockDraftVersion } }
              : { draft: null },
          })),
        }),
      },
      saveDraft: { useMutation: () => ({ mutateAsync: saveDraftMutateAsync }) },
      publish: { useMutation: () => ({ mutateAsync: publishMutateAsync }) },
      rollback: { useMutation: () => ({ mutateAsync: rollbackMutateAsync }) },
      uploadAsset: { useMutation: () => ({ mutateAsync: uploadMutateAsync }) },
    },
    useUtils: () => ({
      storefront: { managed: { invalidate: invalidateManaged } },
    }),
  },
}));

vi.mock("@/storefront/ShowcaseStorefront", () => ({
  ShowcaseStorefront: () => <div data-testid="showcase-stub" />,
}));
vi.mock("@/storefront/ModernStorefront", () => ({
  ModernStorefront: () => <div data-testid="modern-stub" />,
}));
vi.mock("@/storefront/MinimalStorefront", () => ({
  MinimalStorefront: () => <div data-testid="minimal-stub" />,
}));
vi.mock("@/storefront/BoldStorefront", () => ({
  BoldStorefront: () => <div data-testid="bold-stub" />,
}));
vi.mock("@/storefront/BoutiqueStorefront", () => ({
  BoutiqueStorefront: () => <div data-testid="boutique-stub" />,
}));
vi.mock("@/storefront/LuxuryMinimalStorefront", () => ({
  LuxuryMinimalStorefront: () => <div data-testid="luxury-minimal-stub" />,
}));

Element.prototype.scrollIntoView = vi.fn();

function buildCustomizedShowcaseConfig(): StorefrontConfig {
  const base = JSON.parse(JSON.stringify(DEFAULT_SHOWCASE_CONFIG)) as StorefrontConfig;
  const sections = base.sections.map(section => {
    if (section.type === "announcement") {
      return {
        ...section,
        enabled: true,
        settings: { ...section.settings, text: "شحن سريع لكل الولايات" },
      };
    }
    if (section.type === "hero") {
      return {
        ...section,
        items: [
          {
            id: "hero-custom-1",
            badge: "حصري",
            name: "تشكيلة الشتاء",
            text: "وصف الشريحة الأولى",
            imageUrl: "https://cdn.example.com/hero-1-desktop.webp",
            mobileImageUrl: "https://cdn.example.com/hero-1-mobile.webp",
            ctaLabel: "اكتشف الآن",
            ctaHref: "#showcase-featured",
          },
          {
            id: "hero-custom-2",
            badge: "محدود",
            name: "اختيارات اليوم",
            text: "وصف الشريحة الثانية",
            imageUrl: "https://cdn.example.com/hero-2-desktop.webp",
            mobileImageUrl: "https://cdn.example.com/hero-2-mobile.webp",
            ctaLabel: "تسوق المجموعة",
            ctaHref: "#showcase-grid",
          },
        ],
      };
    }
    if (section.type === "categories") {
      return {
        ...section,
        items: [
          {
            id: "cat-decor",
            name: "ديكور منزلي",
            imageUrl: "https://cdn.example.com/cat-decor.webp",
          },
          {
            id: "cat-tech",
            name: "إلكترونيات",
            imageUrl: "https://cdn.example.com/cat-tech.webp",
          },
        ],
      };
    }
    if (section.type === "promo") {
      return {
        ...section,
        settings: {
          ...section.settings,
          imageUrl: "https://cdn.example.com/promo-custom.webp",
        },
      };
    }
    return section;
  });

  // Custom non-default order: swap product_grid before promo
  const promoIdx = sections.findIndex(s => s.type === "promo");
  const gridIdx = sections.findIndex(s => s.type === "product_grid");
  const reordered = [...sections];
  const [gridSection] = reordered.splice(gridIdx, 1);
  reordered.splice(promoIdx, 0, gridSection);

  return {
    ...base,
    sections: reordered.map((s, order) => ({ ...s, order })),
  };
}

function renderWithLanguage(ui: React.ReactElement) {
  localStorage.setItem("ordream:locale", "ar");
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

describe("StoreEditorPage showcase linking & preservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockDraftVersion = 7;
    saveDraftMutateAsync.mockResolvedValue({ conflict: false, version: 8 });
    publishMutateAsync.mockResolvedValue({ versionNumber: 9 });
  });

  afterEach(cleanup);

  it("shows the dedicated quick editor banner only for showcase and navigates to /store/template-editor", () => {
    mockDraftConfig = buildCustomizedShowcaseConfig();
    const { unmount } = renderWithLanguage(<StoreEditorPage />);

    const banner = screen.getByTestId("showcase-quick-editor-banner");
    expect(banner.textContent).toContain("صورة الهاتف والحاسوب");
    expect(banner.textContent).toContain("شريط الإعلان");
    expect(banner.textContent).toContain("ترتيب الأقسام");
    expect(banner.textContent).toContain("صور الفئات");

    fireEvent.click(
      screen.getByRole("button", { name: "فتح المحرر المخصص لقالب Showcase" })
    );
    expect(setLocation).toHaveBeenCalledWith("/store/template-editor");

    unmount();
    setLocation.mockClear();

    mockDraftConfig = JSON.parse(JSON.stringify(DEFAULT_MODERN_CONFIG)) as StorefrontConfig;
    renderWithLanguage(<StoreEditorPage />);
    expect(screen.queryByTestId("showcase-quick-editor-banner")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "فتح المحرر المخصص لقالب Showcase" })
    ).toBeNull();
  });

  it("shows the quick editor banner for luxury-minimal as well", () => {
    mockDraftConfig = {
      ...buildCustomizedShowcaseConfig(),
      templateKey: "luxury-minimal",
    };
    renderWithLanguage(<StoreEditorPage />);

    expect(screen.getByTestId("showcase-quick-editor-banner")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "فتح المحرر المخصص لقالب Luxury Minimal" })
    );
    expect(setLocation).toHaveBeenCalledWith("/store/template-editor");
  });

  it("preserves all showcase settings when editing, saving draft, publishing, and validating through the old editor", async () => {
    mockDraftConfig = buildCustomizedShowcaseConfig();
    const expectedOrder = [...mockDraftConfig.sections]
      .sort((a, b) => a.order - b.order)
      .map(s => s.id);
    const expectedHeroItems = mockDraftConfig.sections.find(s => s.type === "hero")!.items;
    const expectedCategoryItems = mockDraftConfig.sections.find(s => s.type === "categories")!.items;

    renderWithLanguage(<StoreEditorPage />);

    // 1. Edit a theme color in the old editor ThemePanel
    const primaryColorInput = screen.getByLabelText("اللون الأساسي");
    fireEvent.change(primaryColorInput, { target: { value: "#114B44" } });

    // 2. Toggle a non-showcase-critical section (newsletter) inside SectionSettingsDialog
    const newsletterRow = screen.getAllByText("النشرة")[0].closest("[role=button]") as HTMLElement;
    fireEvent.click(newsletterRow);
    const dialog = screen.getByRole("dialog", { name: "إعدادات القسم: النشرة" });
    const enabledCheckbox = dialog.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(enabledCheckbox);
    fireEvent.click(screen.getByRole("button", { name: "تم" }));

    // 3. Publish (flushes saveDraft then calls publishMutation)
    fireEvent.click(screen.getByRole("button", { name: "نشر" }));
    await waitFor(() => expect(saveDraftMutateAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(publishMutateAsync).toHaveBeenCalledTimes(1));

    const savedPayload = saveDraftMutateAsync.mock.calls[0][0].config as StorefrontConfig;
    expect(publishMutateAsync).toHaveBeenCalledWith({ expectedDraftVersion: 8 });

    // Run through all backend validation/normalization helpers
    const strictCheck = validateStorefrontConfig(savedPayload);
    expect(strictCheck.ok).toBe(true);
    const storedCheck = validateStoredStorefrontConfig(savedPayload);
    expect(storedCheck.ok).toBe(true);
    const withOffers = ensureOffersSection(storedCheck.data!);

    // Verify zero showcase fields dropped
    const announcement = withOffers.sections.find(s => s.type === "announcement")!;
    expect(announcement.enabled).toBe(true);
    expect(announcement.settings.text).toBe("شحن سريع لكل الولايات");

    const hero = withOffers.sections.find(s => s.type === "hero")!;
    expect(hero.items).toEqual(expectedHeroItems);
    expect(hero.items?.[0].mobileImageUrl).toBe("https://cdn.example.com/hero-1-mobile.webp");
    expect(hero.items?.[0].ctaLabel).toBe("اكتشف الآن");
    expect(hero.items?.[0].ctaHref).toBe("#showcase-featured");
    expect(hero.items?.[0].badge).toBe("حصري");

    const categories = withOffers.sections.find(s => s.type === "categories")!;
    expect(categories.items).toEqual(expectedCategoryItems);
    expect(categories.items?.[0].imageUrl).toBe("https://cdn.example.com/cat-decor.webp");

    const promo = withOffers.sections.find(s => s.type === "promo")!;
    expect(promo.settings.imageUrl).toBe("https://cdn.example.com/promo-custom.webp");

    // Verify theme edit & newsletter edit were applied without losing custom section order
    expect(
      String(withOffers.theme?.colors?.["--sf-color-primary"] ?? "").toLowerCase()
    ).toBe("#114b44");
    expect(withOffers.sections.find(s => s.type === "newsletter")?.enabled).toBe(true);
    // Relative custom order (product_grid before promo) preserved
    const actualOrder = [...withOffers.sections].sort((a, b) => a.order - b.order).map(s => s.id);
    expect(actualOrder.indexOf("product_grid")).toBeLessThan(actualOrder.indexOf("promo"));
    // Offers stays right after product grid/featured products via ensureOffersSection; other relative order intact
    expect(expectedOrder.indexOf("product_grid")).toBeLessThan(expectedOrder.indexOf("promo"));
    expect(actualOrder.filter(id => id !== "offers")).toEqual(
      expectedOrder.filter(id => id !== "offers")
    );
  });
});
