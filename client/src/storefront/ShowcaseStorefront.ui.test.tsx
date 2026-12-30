/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SHOWCASE_CONFIG,
  type StorefrontConfig,
} from "@shared/storefront/storefrontConfig";
import { ShowcaseStorefront } from "./ShowcaseStorefront";

const mocks = vi.hoisted(() => ({
  products: [] as Array<Record<string, unknown>>,
  categories: [] as Array<Record<string, unknown>>,
  addItem: vi.fn(),
  setLocation: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    info: mocks.toastInfo,
    error: mocks.toastError,
  },
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/store", mocks.setLocation],
}));
vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    items: [],
    itemCount: 2,
    subtotal: 0,
    addItem: mocks.addItem,
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  }),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: mocks.products, error: null }),
      },
    },
    categories: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: mocks.categories, error: null }),
      },
    },
    offers: {
      publicList: {
        useQuery: () => ({ isLoading: false, data: [], error: null }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({ isLoading: false, data: undefined }),
      },
    },
  },
}));

const REAL_PRODUCTS = [
  {
    id: 10,
    title: "سماعة لاسلكية برو",
    description: "صوت نقي وبطارية طويلة",
    productKind: "physical",
    currency: "DZD",
    collectionName: "إلكترونيات",
    price: "4500",
    compareAtPrice: "6000",
    inventory: 12,
    trackInventory: true,
    continueSelling: false,
    images: [
      { id: 1, url: "/p1.webp", altText: "سماعة" },
      { id: 101, url: "/p1-alt.webp", altText: "سماعة زاوية ثانية" },
    ],
    variants: [],
  },
  {
    id: 11,
    title: "ساعة ذكية رياضية",
    description: "مقاومة للماء",
    productKind: "physical",
    currency: "DZD",
    collectionName: "إكسسوارات",
    price: "7200",
    compareAtPrice: null,
    inventory: 5,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 2, url: "/p2.webp", altText: "ساعة" }],
    variants: [],
  },
  {
    id: 12,
    title: "حقيبة ظهر عملية",
    description: "خامة مقاومة للماء",
    productKind: "physical",
    currency: "DZD",
    collectionName: "إكسسوارات",
    price: "5400",
    compareAtPrice: "6400",
    inventory: 8,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 3, url: "/p3.webp", altText: "حقيبة" }],
    variants: [],
  },
  {
    id: 13,
    title: "مصباح قراءة محمول",
    description: "إضاءة مريحة قابلة للشحن",
    productKind: "physical",
    currency: "DZD",
    collectionName: "ديكور",
    price: "3200",
    compareAtPrice: null,
    inventory: 15,
    trackInventory: true,
    continueSelling: false,
    images: [{ id: 4, url: "/p4.webp", altText: "مصباح" }],
    variants: [],
  },
];

describe("ShowcaseStorefront (Direction B — Structured Retail)", () => {
  beforeEach(() => {
    mocks.products = [];
    mocks.categories = [];
    mocks.addItem.mockReset();
    mocks.setLocation.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastInfo.mockReset();
    mocks.toastError.mockReset();
  });
  afterEach(() => cleanup());

  it("renders clean truthful empty state for public visitors of an empty store (zero demo items, prices, categories, banner, or demo hero images)", () => {
    const { container } = render(
      <ShowcaseStorefront config={DEFAULT_SHOWCASE_CONFIG} storeName="دار النخبة" />
    );

    expect(screen.getAllByText("دار النخبة").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("لا توجد منتجات متاحة حاليا")).toBeTruthy();

    // Zero demo markers, products, prices, categories, or demo images
    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(
      screen.queryByText("معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي")
    ).toBeNull();
    expect(screen.queryByText("مصباح مكتب معدني عصري")).toBeNull();
    expect(screen.queryByText("7,200 دج")).toBeNull();
    expect(screen.queryByText("ديكور وإضاءة")).toBeNull();
    expect(container.querySelectorAll('img[src*="/demo/showcase/"]')).toHaveLength(0);
    expect(container.querySelectorAll("button")).toHaveLength(0);

    // Zero default promises outside the compliance footer legal route (/store/returns)
    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('footer a[href="/store/returns"]').forEach(el => el.remove());
    expect(clone.textContent ?? "").not.toMatch(
      /(-\d+%|\d+%\s*خصم|ضمان|إرجاع|توصيل|شحن|58 ولاية|تقييم|★)/
    );
  });

  it("renders demo items and banner in merchant preview mode (allowDemo=true), strictly blocks cart add, and opens demo preview in-memory without navigating to /p/demo-1", async () => {
    render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
        allowDemo
      />
    );

    expect(
      screen.getByText("معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي")
    ).toBeTruthy();
    expect(screen.getAllByText("تجريبي").length).toBeGreaterThan(0);

    // 6 unique demo items split across rail (3) and grid (3) with zero duplicates
    expect(screen.getAllByText("مصباح مكتب معدني عصري")).toHaveLength(1);
    expect(screen.getAllByText("سماعات لاسلكية بيضاء")).toHaveLength(1);

    // Clicking add-to-cart on a demo item must NOT touch CartContext
    const addButtons = screen.getAllByRole("button", { name: "أضف إلى السلة" });
    fireEvent.click(addButtons[0]);
    expect(mocks.addItem).not.toHaveBeenCalled();
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو طلبه"
    );

    // Clicking a demo card opens read-only preview in-memory without navigating to /p/demo-1
    fireEvent.click(screen.getByText("مصباح مكتب معدني عصري"));
    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        "منتج تجريبي للمعاينة فقط — لا يمكن إضافته للسلة أو إرسال طلب"
      )
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: /إضافة إلى السلة/ }) as HTMLButtonElement).disabled
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: /تأكيد الطلب والدفع عند الاستلام/,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);

    // Back returns to storefront preview without route navigation
    fireEvent.click(screen.getByRole("button", { name: /العودة للمتجر/ }));
    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(
      screen.getByText("معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي")
    ).toBeTruthy();
  });

  it("hides all demo items and banner when real products exist, and adds real product with checkmark feedback", () => {
    mocks.products = REAL_PRODUCTS;
    render(
      <ShowcaseStorefront config={DEFAULT_SHOWCASE_CONFIG} storeName="متجر شو كيس" />
    );

    expect(screen.queryByText("تجريبي")).toBeNull();
    expect(
      screen.queryByText("معاينة بمحتوى تجريبي — يختفي تلقائياً عند إضافة أول منتج حقيقي")
    ).toBeNull();

    // 4 real products split cleanly across rail (2) + grid (2) with zero overlap
    expect(screen.getAllByText("سماعة لاسلكية برو")).toHaveLength(1);
    expect(screen.getAllByText("مصباح قراءة محمول")).toHaveLength(1);
    expect(screen.queryByText("لا توجد منتجات متاحة حاليا")).toBeNull();
    expect(screen.getAllByText("منتجاتنا").length).toBeGreaterThan(0);

    const firstAddBtn = screen.getAllByRole("button", { name: "أضف إلى السلة" })[0];
    fireEvent.click(firstAddBtn);
    expect(mocks.addItem).toHaveBeenCalledTimes(1);
    expect(firstAddBtn.getAttribute("data-added")).toBe("true");
    expect(firstAddBtn.getAttribute("aria-label")).toBe("تمت الإضافة إلى السلة");
  });

  it("hides announcement bar when disabled and renders it when enabled with text", () => {
    const { rerender } = render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
        allowDemo
      />
    );
    expect(
      screen.queryByText("مرحباً بكم في المتجر — الدفع عند الاستلام متاح")
    ).toBeNull();

    const withAnnouncement: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "announcement"
          ? { ...s, enabled: true, settings: { ...s.settings, text: "شحن سريع لكل الولايات" } }
          : s
      ),
    };
    rerender(
      <ShowcaseStorefront config={withAnnouncement} storeName="متجر شو كيس" allowDemo />
    );
    expect(screen.getByText("شحن سريع لكل الولايات")).toBeTruthy();
  });

  it("renders responsive <picture> hero slider with sleek heights, desktop <source>, and slide switching", () => {
    const { container } = render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
        allowDemo
      />
    );

    const firstSlide = container.querySelector('[data-slide-index="0"]');
    expect(firstSlide?.className).toContain("h-[212px]");
    expect(firstSlide?.className).toContain("md:h-[320px]");
    expect(firstSlide?.className).toContain("lg:h-[340px]");

    const sources = container.querySelectorAll('picture source[media="(min-width: 768px)"]');
    expect(sources.length).toBe(2);
    expect(sources[0].getAttribute("srcset")).toBe("/demo/showcase/hero-1-desktop.webp");

    const imgs = container.querySelectorAll("picture img");
    expect(imgs[0].getAttribute("src")).toBe("/demo/showcase/hero-1-mobile.webp");
    expect(imgs[0].getAttribute("loading")).toBe("eager");
    expect(imgs[1].getAttribute("loading")).toBe("lazy");

    expect(screen.getByText("1 / 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "الشريحة التالية" }));
    expect(screen.getByText("2 / 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "الشريحة السابقة" }));
    expect(screen.getByText("1 / 2")).toBeTruthy();
  });

  it("uses full-width desktop grid in featured rail for <=4 items and horizontal scroll with arrows for >4 items", () => {
    // Merchant preview empty store -> 3 demo items in featured rail -> md:grid-cols-3, no desktop rail arrows
    const { container, unmount } = render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
        allowDemo
      />
    );
    const demoTrack = container.querySelector('#showcase-featured [data-featured-layout]');
    expect(demoTrack?.getAttribute("data-featured-layout")).toBe("desktop-grid");
    expect(demoTrack?.className).toContain("md:grid-cols-3");
    expect(screen.queryByRole("button", { name: "السابق" })).toBeNull();
    expect(screen.queryByRole("button", { name: "التالي" })).toBeNull();
    unmount();

    // 10 real products -> 5 items in featured rail -> desktop horizontal scroll with arrows
    mocks.products = Array.from({ length: 10 }, (_, idx) => ({
      ...REAL_PRODUCTS[0],
      id: 100 + idx,
      title: `منتج حقيقي ${idx + 1}`,
    }));
    const { container: c2 } = render(
      <ShowcaseStorefront config={DEFAULT_SHOWCASE_CONFIG} storeName="متجر شو كيس" />
    );
    const scrollTrack = c2.querySelector('#showcase-featured [data-featured-layout]');
    expect(scrollTrack?.getAttribute("data-featured-layout")).toBe("desktop-scroll");
    expect(scrollTrack?.className).not.toContain("md:grid-cols-");
    expect(screen.getByRole("button", { name: "السابق" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "التالي" })).toBeTruthy();
  });

  it("filters cleanly via search and category chips with zero duplicate product cards", () => {
    mocks.products = REAL_PRODUCTS;
    render(
      <ShowcaseStorefront config={DEFAULT_SHOWCASE_CONFIG} storeName="متجر شو كيس" />
    );

    const searchInput = screen.getByPlaceholderText("ابحث عن منتج...");
    fireEvent.change(searchInput, { target: { value: "ساعة" } });
    expect(screen.getAllByText("ساعة ذكية رياضية")).toHaveLength(1);
    expect(screen.queryByText("سماعة لاسلكية برو")).toBeNull();

    // Clear search and filter by header category chip
    fireEvent.click(screen.getByRole("button", { name: "مسح البحث" }));
    fireEvent.click(screen.getAllByRole("button", { name: "إلكترونيات" })[0]);
    expect(screen.getAllByText("سماعة لاسلكية برو")).toHaveLength(1);
    expect(screen.queryByText("ساعة ذكية رياضية")).toBeNull();
  });

  it("merges merchant category item images onto real categories and closes mobile drawer on Escape", () => {
    mocks.products = REAL_PRODUCTS;
    mocks.categories = [{ id: 1, name: "إلكترونيات", slug: "electronics", imageUrl: null }];
    const configWithCatImg: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "categories"
          ? {
              ...s,
              items: [{ id: "c1", name: "إلكترونيات", imageUrl: "/demo/showcase/prod-4.webp" }],
            }
          : s
      ),
    };

    const { container } = render(
      <ShowcaseStorefront config={configWithCatImg} storeName="متجر شو كيس" />
    );

    const catImg = container.querySelector('#showcase-categories img[src="/demo/showcase/prod-4.webp"]');
    expect(catImg).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "القائمة" }));
    expect(screen.getByRole("dialog", { name: "قائمة التنقل" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "قائمة التنقل" })).toBeNull();
  });

  it("renders zero default promises, ratings, discount badges, or strikethrough prices on empty default showcase preview, and shows discounts only for real merchant products with compareAtPrice > price", () => {
    const { container, rerender } = render(
      <ShowcaseStorefront
        config={DEFAULT_SHOWCASE_CONFIG}
        storeName="متجر شو كيس"
        allowDemo
      />
    );

    // Clone body excluding the compliance footer legal link (/store/returns -> "سياسة الإرجاع")
    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('footer a[href="/store/returns"]').forEach(el => el.remove());
    const storefrontText = clone.textContent ?? "";

    expect(storefrontText).not.toMatch(
      /(-\d+%|\d+%\s*خصم|ضمان|إرجاع|توصيل|شحن|58 ولاية|تقييم|★)/
    );
    expect(container.querySelectorAll(".line-through")).toHaveLength(0);

    // Once real merchant products load, only items with compareAtPrice > price show discount badges & strikethrough
    mocks.products = [
      REAL_PRODUCTS[0], // price 4500, compareAtPrice 6000 -> -25%
      REAL_PRODUCTS[1], // price 7200, compareAtPrice null -> no discount
    ];
    rerender(<ShowcaseStorefront config={DEFAULT_SHOWCASE_CONFIG} storeName="متجر شو كيس" />);
    expect(screen.getAllByText("-25%").length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".line-through").length).toBeGreaterThan(0);
  });

  it("blocks unsafe hero ctaHref values and allows safe internal navigation paths", () => {
    const configWithCtas: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
        s.type === "hero"
          ? {
              ...s,
              items: [
                {
                  id: "unsafe-js",
                  name: "شريحة غير آمنة 1",
                  ctaLabel: "زر جافاسكريبت",
                  ctaHref: "javascript:alert(1)",
                },
                {
                  id: "unsafe-data",
                  name: "شريحة غير آمنة 2",
                  ctaLabel: "زر بيانات",
                  ctaHref: "data:text/html,test",
                },
                {
                  id: "safe-internal",
                  name: "شريحة داخلية آمنة",
                  ctaLabel: "تصفح الفئة",
                  ctaHref: "/store/category/new",
                },
              ],
            }
          : s
      ),
    };

    render(
      <ShowcaseStorefront
        config={configWithCtas}
        storeName="متجر شو كيس"
        allowDemo
      />
    );

    expect(() =>
      fireEvent.click(screen.getByRole("button", { name: "زر جافاسكريبت" }))
    ).not.toThrow();
    expect(() =>
      fireEvent.click(screen.getByRole("button", { name: "زر بيانات" }))
    ).not.toThrow();
    expect(mocks.setLocation).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "تصفح الفئة" }));
    expect(mocks.setLocation).toHaveBeenCalledWith("/store/category/new");
  });

  it("hides the newsletter section in showcase even when enabled: true without mutating config", () => {
    const configWithNewsletter: StorefrontConfig = {
      ...DEFAULT_SHOWCASE_CONFIG,
      sections: DEFAULT_SHOWCASE_CONFIG.sections.some(s => s.type === "newsletter")
        ? DEFAULT_SHOWCASE_CONFIG.sections.map(s =>
            s.type === "newsletter"
              ? {
                  ...s,
                  enabled: true,
                  settings: { ...s.settings, title: "اشترك ليصلك الجديد" },
                }
              : s
          )
        : [
            ...DEFAULT_SHOWCASE_CONFIG.sections,
            {
              id: "newsletter",
              type: "newsletter",
              enabled: true,
              order: 8,
              settings: { title: "اشترك ليصلك الجديد" },
            },
          ],
    };

    // Public mode with real products
    mocks.products = REAL_PRODUCTS;
    const { container, unmount } = render(
      <ShowcaseStorefront config={configWithNewsletter} storeName="دار النخبة" />
    );
    expect(container.querySelector('input[type="email"]')).toBeNull();
    expect(screen.queryByText("اشترك ليصلك الجديد")).toBeNull();
    expect(screen.queryByText(/النشرة البريدية/)).toBeNull();
    expect(
      configWithNewsletter.sections.find(s => s.type === "newsletter")?.enabled
    ).toBe(true);
    unmount();

    // Merchant preview mode (allowDemo)
    mocks.products = [];
    const { container: c2 } = render(
      <ShowcaseStorefront
        config={configWithNewsletter}
        storeName="دار النخبة"
        allowDemo
      />
    );
    expect(c2.querySelector('input[type="email"]')).toBeNull();
    expect(screen.queryByText("اشترك ليصلك الجديد")).toBeNull();
    expect(screen.queryByText(/النشرة البريدية/)).toBeNull();
    expect(
      configWithNewsletter.sections.find(s => s.type === "newsletter")?.enabled
    ).toBe(true);
  });
});
