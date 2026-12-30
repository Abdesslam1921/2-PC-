/* @vitest-environment jsdom */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FloatingChatbot from "@/components/FloatingChatbot";
import ProductLanding from "./ProductLanding";

const mocks = vi.hoisted(() => ({
  createOrder: vi.fn(),
  setLocation: vi.fn(),
  publicGetSpy: vi.fn(),
  quoteForProductMock: vi.fn(),
  routeId: "7",
  publicConfig: null as null | {
    templateKey: string;
    storeName?: string;
    config: {
      theme?: Record<string, unknown>;
      sections?: Array<{
        id: string;
        type: string;
        enabled: boolean;
        order: number;
        settings?: Record<string, unknown>;
      }>;
    };
  },
  product: null as null | Record<string, unknown>,
}));

const sampleProduct = {
  id: 7,
  title: "حقيبة عملية",
  description: "حقيبة يومية",
  productType: "إكسسوارات",
  collectionName: null,
  price: "4200.00",
  compareAtPrice: "5100.00",
  inventory: 4,
  trackInventory: true,
  continueSelling: false,
  images: [{ id: 1, url: "/bag.jpg", altText: "حقيبة عملية" }],
  variants: [
    {
      id: 11,
      color: "أسود",
      size: "متوسط",
      price: "4200.00",
      compareAtPrice: "5100.00",
      stock: 4,
      available: true,
    },
  ],
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      publicGet: {
        useQuery: (
          input: unknown,
          options?: { enabled?: boolean }
        ) => {
          mocks.publicGetSpy(input, options);
          if (options?.enabled === false) {
            return {
              isLoading: false,
              data: undefined,
            };
          }
          return {
            isLoading: false,
            data: mocks.product,
          };
        },
      },
    },
    orders: {
      createCod: {
        useMutation: () => ({
          mutate: mocks.createOrder,
          isPending: false,
          error: null,
        }),
      },
    },
    messageOrder: {
      publicForProduct: {
        useQuery: () => ({ data: undefined, isLoading: false }),
      },
      submit: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({
          data: mocks.publicConfig,
          isLoading: false,
        }),
      },
    },
    delivery: {
      quoteForProduct: {
        useQuery: (
          input: {
            productId: number;
            wilaya: string;
            wilayaCode?: string;
            deliveryMethod: "office" | "home";
          },
          options?: { enabled?: boolean }
        ) => mocks.quoteForProductMock(input, options),
      },
    },
  },
}));
vi.mock("@/components/AIChatBox", () => ({
  AIChatBox: ({ placeholder }: { placeholder?: string }) => (
    <textarea placeholder={placeholder} />
  ),
}));
vi.mock("wouter", () => ({
  useLocation: () => [`/p/${mocks.routeId}`, mocks.setLocation],
  useRoute: () => [true, { id: mocks.routeId }],
}));

describe("ProductLanding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.routeId = "7";
    mocks.publicConfig = null;
    mocks.product = sampleProduct;
    mocks.quoteForProductMock.mockImplementation(() => ({
      data: { deliveryFee: "0.00", configured: false, free: false },
    }));
    document.head.innerHTML = "";
  });
  afterEach(() => {
    cleanup();
    document.head.innerHTML = "";
  });

  it("submits the selected live variant through the direct COD form", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url === "string" && url.includes("ecotrack_bureaux")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve([
                {
                  code: "16",
                  name: "بئر مراد رايس",
                  wilayaLatin: "Alger",
                  communeLatin: "Bir Mourad Rais",
                  phone: "0",
                },
              ]),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                commune_name: "بئر مراد رايس",
                wilaya_code: "16",
                wilaya_name: "الجزائر",
              },
            ]),
        });
      })
    );
    const { container } = render(<ProductLanding />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
    const mainImage = container.querySelector('img[alt="حقيبة عملية"]');
    expect(mainImage?.getAttribute("loading")).toBe("eager");
    expect(mainImage?.getAttribute("fetchpriority")).toBeNull();
    expect(screen.getByText("حقيبة عملية")).toBeTruthy();
    const nameInput = screen.getByPlaceholderText("الاسم واللقب");
    fireEvent.focus(nameInput);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      Array.from(
        (screen.getByLabelText("الولاية") as HTMLSelectElement).options
      ).some(option => option.textContent?.includes("الجزائر"))
    ).toBe(true);
    fireEvent.change(nameInput, {
      target: { value: "ليلى أحمد" },
    });
    fireEvent.change(screen.getByPlaceholderText("05xxxxxxxx"), {
      target: { value: "0550000000" },
    });
    fireEvent.change(screen.getByLabelText("الولاية"), {
      target: { value: "الجزائر" },
    });
    fireEvent.change(screen.getByLabelText("البلدية"), {
      target: { value: "بئر مراد رايس" },
    });
    fireEvent.click(screen.getByLabelText("زيادة الكمية"));
    fireEvent.click(
      screen.getByText("تأكيد الطلب والدفع عند الاستلام").closest("button")!
    );
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: "ليلى أحمد",
        wilaya: "الجزائر",
        address: "بئر مراد رايس",
        lines: [{ productId: 7, variantId: 11, quantity: 2 }],
      })
    );
  });

  it("shows the not-available empty state when the product does not exist", () => {
    mocks.product = null;
    render(<ProductLanding />);
    expect(screen.getByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
    expect(
      screen.getByText("ربما حُذف من الكتالوج أو توقف بيعه. تصفح بقية منتجات المتجر.")
    ).toBeTruthy();
  });

  it("applies the published template theme tokens on the product page", () => {
    mocks.publicConfig = {
      templateKey: "bold",
      config: { theme: {} },
    };
    const { container } = render(<ProductLanding />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#F5B13D");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#0C2A26"
    );
    const submit = screen
      .getAllByRole("button")
      .find(button => button.getAttribute("type") === "submit")!;
    expect(submit.className).toContain(
      "text-[var(--sf-color-primary-foreground,#FFFFFF)]"
    );
  });

  it("shows legal links under COD and in the footer with optional contact/RC/NIF from boot", () => {
    const script = document.createElement("script");
    script.id = "sf-store-public";
    script.type = "application/json";
    script.textContent = JSON.stringify({
      storeName: "متجر الاختبار",
      contact: {
        phone: "0550111222",
        email: "owner@example.com",
        address: "وهران",
        rc: "RC-777",
        nif: "NIF-777",
      },
      legal: { privacy: "خصوصية", terms: "", returns: "" },
    });
    document.body.appendChild(script);
    try {
      render(<ProductLanding />);
      for (const label of [
        "سياسة الخصوصية",
        "الشروط والأحكام",
        "سياسة الإرجاع",
      ]) {
        expect(screen.getAllByRole("link", { name: label }).length).toBeGreaterThanOrEqual(2);
      }
      expect(screen.getAllByText("0550111222").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("owner@example.com").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("RC-777")).toBeTruthy();
      expect(screen.getByText("NIF-777")).toBeTruthy();
    } finally {
      script.remove();
    }
  });

  it("exposes accessible names and pressed states for images, variants, delivery and FAQ", () => {
    mocks.product = {
      ...sampleProduct,
      images: [
        { id: 1, url: "/bag-1.jpg", altText: "حقيبة عملية" },
        { id: 2, url: "/bag-2.jpg", altText: "حقيبة عملية - خلف" },
      ],
      variants: [
        sampleProduct.variants[0],
        {
          ...sampleProduct.variants[0],
          id: 12,
          color: "أبيض",
          size: "كبير",
        },
      ],
    };
    render(<ProductLanding />);
    const firstImage = screen.getByRole("button", {
      name: "عرض الصورة 1 من 2",
    });
    const secondImage = screen.getByRole("button", {
      name: "عرض الصورة 2 من 2",
    });
    expect(firstImage.getAttribute("aria-pressed")).toBe("true");
    expect(secondImage.getAttribute("aria-pressed")).toBe("false");
    expect(
      screen.getByRole("button", { name: "أسود · متوسط" }).getAttribute(
        "aria-pressed"
      )
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "أبيض · كبير" }).getAttribute(
        "aria-pressed"
      )
    ).toBe("false");
    expect(
      screen.getByRole("button", { name: "إلى المنزل" }).getAttribute(
        "aria-pressed"
      )
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "إلى المكتب" }).getAttribute(
        "aria-pressed"
      )
    ).toBe("false");

    const faqButton = screen.getByRole("button", {
      name: "كيف أدفع قيمة الطلب؟",
    });
    const controls = faqButton.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    const panel = document.getElementById(controls!);
    expect(panel).toBeTruthy();
    expect(panel?.getAttribute("role")).toBe("region");
    expect(faqButton.getAttribute("aria-expanded")).toBe("true");
    expect(panel?.hasAttribute("hidden")).toBe(false);
    fireEvent.click(faqButton);
    expect(faqButton.getAttribute("aria-expanded")).toBe("false");
    expect(panel?.hasAttribute("hidden")).toBe(true);
  });

  it("supports ProductGallery thumbnail selection with rounded-[10px], counter updates, and Zoom Lightbox 2x zoom + Escape close on showcase template", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "متجر النور",
      config: { theme: {} },
    };
    mocks.product = {
      ...sampleProduct,
      images: [
        { id: 1, url: "/bag-1.jpg", altText: "حقيبة عملية" },
        { id: 2, url: "/bag-2.jpg", altText: "حقيبة عملية - زاوية ثانية" },
      ],
    };
    render(<ProductLanding />);

    const counter = await screen.findByTestId("gallery-counter");
    expect(counter.getAttribute("dir")).toBe("ltr");
    expect(counter.textContent?.trim()).toBe("1 / 2");

    const firstThumb = screen.getByRole("button", { name: "عرض الصورة 1 من 2" });
    const secondThumb = screen.getByRole("button", { name: "عرض الصورة 2 من 2" });
    expect(firstThumb.className).toContain("rounded-[10px]");
    expect(secondThumb.className).toContain("rounded-[10px]");
    expect(firstThumb.className).not.toContain("rounded-xl");
    expect(firstThumb.getAttribute("aria-pressed")).toBe("true");
    expect(secondThumb.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(secondThumb);
    expect(firstThumb.getAttribute("aria-pressed")).toBe("false");
    expect(secondThumb.getAttribute("aria-pressed")).toBe("true");
    expect(counter.textContent?.trim()).toBe("2 / 2");

    fireEvent.click(
      screen.getByRole("button", { name: "تكبير صورة حقيبة عملية (2 من 2)" })
    );
    const dialog = screen.getByRole("dialog", { name: "معاينة صور حقيبة عملية" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    const zoomTrigger = screen.getByRole("button", { name: "تكبير الصورة مرتين" });
    expect(zoomTrigger.getAttribute("data-zoomed")).toBe("false");
    fireEvent.click(zoomTrigger);
    expect(
      screen
        .getByRole("button", { name: "إلغاء التكبير" })
        .getAttribute("data-zoomed")
    ).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders the sticky mobile CTA with live price on showcase template and hides when the order form enters view", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "متجر النور",
      config: { theme: {} },
    };
    let observerCallback: ((entries: IntersectionObserverEntry[]) => void) | null = null;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: (entries: IntersectionObserverEntry[]) => void) {
          observerCallback = cb;
        }
        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
      }
    );

    try {
      render(<ProductLanding />);
      const stickyBar = await screen.findByTestId("sticky-mobile-cta");
      expect(stickyBar.className).toContain("lg:hidden");
      expect(stickyBar.textContent).toContain("اطلب الآن — الدفع عند الاستلام");
      expect(stickyBar.textContent).toContain("دج");
      expect(observe).toHaveBeenCalled();

      act(() => {
        observerCallback?.([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      expect(screen.queryByTestId("sticky-mobile-cta")).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("renders showcase PDP with real store name + logo, never لوحة إدارة المتجر, and only الدفع عند الاستلام without default promises", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "دار الحرفية",
      config: {
        theme: {},
        sections: [
          {
            id: "header",
            type: "header",
            enabled: true,
            order: 0,
            settings: { logoUrl: "/uploads/dar-logo.webp" },
          },
        ],
      },
    };
    const { container } = render(<ProductLanding />);

    await screen.findAllByText("دار الحرفية");
    expect(container.querySelector('[data-sf-pdp="showcase"]')).toBeTruthy();
    const logoImg = container.querySelector(
      'img[src="/uploads/dar-logo.webp"][alt="دار الحرفية"]'
    );
    expect(logoImg).toBeTruthy();
    expect(screen.queryByText(/لوحة إدارة المتجر/)).toBeNull();
    expect(screen.getAllByText("الدفع عند الاستلام").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/ضمان الاسترجاع/)).toBeNull();
    expect(screen.queryByText(/توصيل لـ 58 ولاية/)).toBeNull();
  });

  it("keeps legacy modern template on the exact original ProductLanding layout", () => {
    mocks.publicConfig = {
      templateKey: "modern",
      storeName: "متجر كلاسيكي",
      config: { theme: {} },
    };
    const { container } = render(<ProductLanding />);

    expect(container.querySelector('[data-sf-pdp="showcase"]')).toBeNull();
    expect(screen.getByText("أسئلة شائعة قبل الطلب")).toBeTruthy();
    expect(screen.getByText("ماذا قال عملاؤنا؟")).toBeTruthy();
  });

  it("renders /p/demo-1 as not-available on modern template and never mounts ShowcaseProductLanding", () => {
    mocks.publicConfig = {
      templateKey: "modern",
      storeName: "متجر كلاسيكي",
      config: { theme: {} },
    };
    mocks.routeId = "demo-1";
    mocks.product = sampleProduct;

    const { container } = render(<ProductLanding />);

    expect(container.querySelector('[data-sf-pdp="showcase"]')).toBeNull();
    expect(screen.getByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
    expect(screen.queryByText(/منتج تجريبي للمعاينة فقط/)).toBeNull();
  });

  it("hides FloatingChatbot when meta app-ai-features is disabled or enabled={false}", () => {
    const first = render(<FloatingChatbot audience="buyer" enabled={false} />);
    expect(first.container.innerHTML).toBe("");
    first.unmount();

    const meta = document.createElement("meta");
    meta.name = "app-ai-features";
    meta.content = "disabled";
    document.head.appendChild(meta);

    const second = render(<FloatingChatbot audience="buyer" variant="compact" />);
    expect(second.container.innerHTML).toBe("");
  });

  it("blocks /p/demo-1 on an empty public showcase store with no demo content and disabled publicGet", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "متجر النور",
      config: { theme: {} },
    };
    mocks.routeId = "demo-1";
    mocks.product = null;

    render(<ProductLanding />);

    expect(await screen.findByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
    expect(screen.queryByText(/تجريبي/)).toBeNull();
    expect(screen.queryByText("مصباح مكتب معدني عصري")).toBeNull();
    expect(screen.queryByText(/نموذج الطلب السريع/)).toBeNull();
    for (const [, options] of mocks.publicGetSpy.mock.calls) {
      expect(options?.enabled).toBe(false);
    }
  });

  it("blocks /p/demo-1 on a populated public showcase store even with preview/demo query params", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "متجر النور",
      config: { theme: {} },
    };
    mocks.routeId = "demo-1";
    mocks.product = sampleProduct;
    window.history.pushState({}, "", "/p/demo-1?preview=1&demo=1");
    try {
      render(<ProductLanding />);

      expect(await screen.findByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
      expect(screen.queryByText(/تجريبي/)).toBeNull();
      expect(screen.queryByText("مصباح مكتب معدني عصري")).toBeNull();
      expect(screen.queryByText(sampleProduct.title)).toBeNull();
      for (const [, options] of mocks.publicGetSpy.mock.calls) {
        expect(options?.enabled).toBe(false);
      }
    } finally {
      window.history.pushState({}, "", "/");
    }
  });

  it("shows the not-available empty state for unknown /p/demo-999 on showcase template without enabling publicGet", async () => {
    mocks.publicConfig = {
      templateKey: "showcase",
      storeName: "متجر النور",
      config: { theme: {} },
    };
    mocks.routeId = "demo-999";
    mocks.product = null;

    render(<ProductLanding />);

    expect(await screen.findByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
    for (const [, options] of mocks.publicGetSpy.mock.calls) {
      expect(options?.enabled).toBe(false);
    }
  });

  it("renders luxury-minimal PDP with uncropped gallery, empty initial wilaya/municipality, data-driven delivery fee, and blocks /p/demo-*", async () => {
    mocks.publicConfig = {
      templateKey: "luxury-minimal",
      storeName: "متجر السكينة",
      config: { theme: {} },
    };
    mocks.quoteForProductMock.mockImplementation(
      (
        input: { wilayaCode?: string; deliveryMethod: "home" | "office" },
        options?: { enabled?: boolean }
      ) => {
        if (!options?.enabled) {
          return { data: { deliveryFee: "0.00", configured: false, free: false } };
        }
        return {
          data: {
            deliveryFee: input.deliveryMethod === "office" ? "450.00" : "600.00",
            configured: true,
            free: false,
          },
        };
      }
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                commune_name: "بئر مراد رايس",
                wilaya_code: "16",
                wilaya_name: "الجزائر",
              },
            ]),
        })
      )
    );

    try {
      const { container, unmount } = render(<ProductLanding />);

      expect(await screen.findByText("حقيبة عملية")).toBeTruthy();
      expect(container.querySelector('[data-sf-pdp="luxury-minimal"]')).toBeTruthy();

      const mainImg = container.querySelector('img[alt="حقيبة عملية"]');
      expect(mainImg?.className).toContain("object-contain");
      expect(mainImg?.className).not.toContain("object-cover");
      const allImgs = Array.from(container.querySelectorAll("img"));
      expect(allImgs.length).toBeGreaterThanOrEqual(2);
      for (const img of allImgs) {
        expect(img.className).toContain("object-contain");
        expect(img.className).not.toContain("object-cover");
        expect(img.className).not.toContain("p-3");
        expect(img.className).not.toContain("p-0.5");
      }

      const wilayaSelect = screen.getByLabelText("الولاية") as HTMLSelectElement;
      const municipalitySelect = screen.getByLabelText("البلدية") as HTMLSelectElement;
      expect(wilayaSelect.value).toBe("");
      expect(municipalitySelect.value).toBe("");

      fireEvent.focus(wilayaSelect);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });
      fireEvent.change(wilayaSelect, { target: { value: "الجزائر" } });
      expect(screen.getByText(/600/)).toBeTruthy();
      expect(screen.getByText(/800/)).toBeTruthy(); // 4200 + 600 = 4800

      fireEvent.click(screen.getByRole("button", { name: "إلى المكتب" }));
      expect(screen.getByText(/450/)).toBeTruthy();
      expect(screen.getByText(/650/)).toBeTruthy(); // 4200 + 450 = 4650
      unmount();

      // When header.settings.showCart is false, PDP hides add-to-cart button
      mocks.publicConfig = {
        templateKey: "luxury-minimal",
        storeName: "متجر السكينة",
        config: {
          theme: {},
          sections: [
            {
              id: "header",
              type: "header",
              enabled: true,
              order: 0,
              settings: { showCart: false },
            },
          ],
        },
      };
      const { unmount: unmountNoCart } = render(<ProductLanding />);
      expect(await screen.findByText("حقيبة عملية")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /إضافة إلى السلة/ })).toBeNull();
      unmountNoCart();
      mocks.publicConfig = {
        templateKey: "luxury-minimal",
        storeName: "متجر السكينة",
        config: { theme: {} },
      };

      // Buyer chat remains hidden when app-ai-features is enabled but app-buyer-chat is disabled
      const aiMeta = document.createElement("meta");
      aiMeta.name = "app-ai-features";
      aiMeta.content = "enabled";
      const chatMeta = document.createElement("meta");
      chatMeta.name = "app-buyer-chat";
      chatMeta.content = "disabled";
      document.head.appendChild(aiMeta);
      document.head.appendChild(chatMeta);
      const { unmount: unmountChatDisabled } = render(<ProductLanding />);
      expect(await screen.findByText("حقيبة عملية")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "فتح الشاتبوت" })).toBeNull();
      unmountChatDisabled();

      // Buyer chat renders when both app-ai-features and app-buyer-chat are enabled, and closes cleanly
      chatMeta.content = "enabled";
      const { unmount: unmountChatEnabled } = render(<ProductLanding />);
      expect(await screen.findByText("حقيبة عملية")).toBeTruthy();
      const openChatBtn = screen.getByRole("button", { name: "فتح الشاتبوت" });
      fireEvent.click(openChatBtn);
      expect(
        await screen.findByPlaceholderText("اكتب سؤالك عن المنتجات...")
      ).toBeTruthy();
      const closeButtons = screen.getAllByRole("button", {
        name: "إغلاق الشاتبوت",
      });
      fireEvent.click(closeButtons[0]);
      expect(
        screen.queryByPlaceholderText("اكتب سؤالك عن المنتجات...")
      ).toBeNull();
      unmountChatEnabled();
      aiMeta.remove();
      chatMeta.remove();

      // Public /p/demo-1 must be blocked on luxury-minimal
      mocks.routeId = "demo-1";
      mocks.publicGetSpy.mockClear();
      render(<ProductLanding />);
      expect(await screen.findByText("هذا المنتج لم يعد متاحًا")).toBeTruthy();
      expect(screen.queryByText(/تجريبي/)).toBeNull();
      for (const [, options] of mocks.publicGetSpy.mock.calls) {
        expect(options?.enabled).toBe(false);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
