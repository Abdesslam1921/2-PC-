/* @vitest-environment jsdom */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProductCreate from "./ProductCreate";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/products/create", mocks.setLocation],
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    categories: {
      list: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
      create: {
        useMutation: () => ({
          mutate: (_input: unknown, options: any) => options?.onSuccess?.({ id: 1 }),
          isPending: false,
        }),
      },
    },
    products: {
      list: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
      create: {
        useMutation: (options: any) => ({
          mutateAsync: async (input: any) => {
            mocks.mutateAsync(input);
            const product = {
              id: 11,
              title: input.title,
              images: [],
              variants: [],
            };
            options.onSuccess?.(product);
            return product;
          },
          isPending: false,
        }),
      },
    },
    landings: {
      list: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function setViewport(width: number) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      const max = /max-width:\s*(\d+)px/.exec(query);
      let matches = true;
      if (min) matches = matches && width >= Number(min[1]);
      if (max) matches = matches && width <= Number(max[1]);
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

function exerciseVariantLayout(layout: "mobile" | "tablet" | "desktop") {
  render(<LanguageProvider><ProductCreate /></LanguageProvider>);
  fireEvent.click(screen.getByRole("switch", { name: "تفعيل المتغيرات" }));

  if (layout === "mobile") {
    expect(screen.getByTestId("variants-cards")).toBeTruthy();
    expect(screen.queryByTestId("variants-table")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("variant-card").length).toBe(6);
  } else {
    expect(screen.getByTestId("variants-table")).toBeTruthy();
    expect(screen.queryByTestId("variants-cards")).toBeNull();
    const table = screen.getByTestId("variants-table");
    const headers = Array.from(table.querySelectorAll("th")).map(
      h => h.textContent
    );
    if (layout === "tablet") {
      expect(headers).toEqual(["المتغير", "الصورة", "التسعير", "المخزون", "متاح"]);
    } else {
      expect(headers).toEqual([
        "المتغير",
        "الصورة",
        "SKU",
        "السعر",
        "قبل التخفيض",
        "المخزون",
        "حد التنبيه",
        "متاح",
      ]);
    }
  }

  const label = "أسود · S";
  const holder = (
    screen.getByText(label).closest("tr") ??
    screen.getByText(label).closest("article")
  ) as HTMLElement;
  expect(holder).toBeTruthy();

  const sku = within(holder).getByLabelText(`SKU ${label}`);
  fireEvent.change(sku, { target: { value: "SKU-AS-1" } });
  expect((sku as HTMLInputElement).value).toBe("SKU-AS-1");

  const price = within(holder).getByLabelText(`السعر ${label}`);
  fireEvent.change(price, { target: { value: "1999" } });
  expect((price as HTMLInputElement).value).toBe("1999");

  const compare = within(holder).getByLabelText(`قبل التخفيض ${label}`);
  fireEvent.change(compare, { target: { value: "2500" } });
  expect((compare as HTMLInputElement).value).toBe("2500");

  const stock = within(holder).getByLabelText(`المخزون ${label}`);
  fireEvent.change(stock, { target: { value: "12" } });
  expect((stock as HTMLInputElement).value).toBe("12");

  const threshold = within(holder).getByLabelText(`حد التنبيه ${label}`);
  fireEvent.change(threshold, { target: { value: "3" } });
  expect((threshold as HTMLInputElement).value).toBe("3");

  const image = within(holder).getByLabelText(`صورة المتغير ${label}`);
  fireEvent.change(image, { target: { value: "" } });
  expect((image as HTMLSelectElement).value).toBe("");

  const available = within(holder).getByRole("switch");
  expect(available.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(available);
  expect(available.getAttribute("aria-checked")).toBe("false");

  if (layout === "mobile") {
    expect(available.className).toContain("min-h-11");
    for (const input of [sku, price, stock, threshold]) {
      expect((input as HTMLElement).className).toContain("h-11");
    }
  }
}

describe("ProductCreate variant interactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("ordream:locale", "ar");
    setViewport(1440);
  });
  afterEach(() => cleanup());

  it("adds and removes a color option, then regenerates the variant rows", () => {
    render(<LanguageProvider><ProductCreate /></LanguageProvider>);

    // The form has several switches; target the variants one by its label.
    fireEvent.click(screen.getByRole("switch", { name: "تفعيل المتغيرات" }));
    const rowCount = () =>
      screen.getByTestId("variants-table").querySelectorAll("tr").length;
    expect(rowCount()).toBe(7);

    fireEvent.change(screen.getByPlaceholderText("أضف لونًا"), {
      target: { value: "أزرق" },
    });
    fireEvent.click(screen.getByLabelText("إضافة لون"));
    expect(screen.getByRole("button", { name: /أزرق/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "تطبيق المتغيرات" }));
    expect(rowCount()).toBe(10);

    fireEvent.click(screen.getByRole("button", { name: /أزرق/ }));
    expect(screen.queryByRole("button", { name: /أزرق/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "تطبيق المتغيرات" }));
    expect(rowCount()).toBe(7);
  });

  it("shows digital delivery settings and sends the uploaded file metadata", async () => {
    vi.stubGlobal(
      "FileReader",
      class {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL() {
          this.result = "data:application/pdf;base64,cGRmLWNvbnRlbnQ=";
          queueMicrotask(() => this.onload?.());
        }
      }
    );
    render(<LanguageProvider><ProductCreate /></LanguageProvider>);
    fireEvent.change(
      screen.getByPlaceholderText("مثال: تيشيرت قطن أساسي"),
      { target: { value: "كتاب رقمي" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /منتج رقمي/ }));
    const file = new File(["pdf-content"], "guide.pdf", {
      type: "application/pdf",
    });
    const fileInput = document.querySelector(
      'input[type="file"][accept*=".pdf"]'
    ) as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(screen.getByText("guide.pdf")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "حفظ المنتج" })[0]);
    await act(async () => {
      for (let index = 0; index < 20; index += 1) await Promise.resolve();
    });
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        productKind: "digital",
        digitalMaxDownloads: 5,
        digitalLinkValidityHours: 72,
        digitalFile: expect.objectContaining({ fileName: "guide.pdf" }),
      })
    );
  });

  it("no longer builds offers inside the product form (they live in /offers)", () => {
    render(<LanguageProvider><ProductCreate /></LanguageProvider>);
    // The quantity-offer builder, the packs card and the Smart Checkout Upsell
    // section were all moved to /offers; the product form must not show them.
    expect(screen.queryByText("العروض والباقات")).toBeNull();
    expect(screen.queryByText("🔥 Smart Checkout Upsell")).toBeNull();
    expect(screen.queryByRole("button", { name: /إضافة عرض/ })).toBeNull();
    expect(mocks.setLocation).not.toHaveBeenCalledWith("/offers");
  });

  it("saves owner-only Costs & Profitability settings", async () => {
    render(<LanguageProvider><ProductCreate /></LanguageProvider>);
    fireEvent.change(
      screen.getByPlaceholderText("مثال: تيشيرت قطن أساسي"),
      { target: { value: "منتج الربحية" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: /تكلفة إجمالية للمخزون/ })
    );
    const costSection = screen
      .getByText("Costs & Profitability")
      .closest("section")!;
    const totalCost = within(costSection).getAllByPlaceholderText("0.00")[0];
    fireEvent.change(totalCost, { target: { value: "1200" } });
    const quantityInput = screen.getByPlaceholderText("1");
    fireEvent.change(quantityInput, { target: { value: "10" } });
    const returnInput = within(costSection)
      .getAllByPlaceholderText("0.00")
      .at(-1)!;
    fireEvent.change(returnInput, { target: { value: "150" } });
    fireEvent.click(
      within(costSection).getByRole("checkbox", { name: "الروتور مجاني" })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "حفظ المنتج" })[0]);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        costAccountingMode: "stock_total",
        costQuantity: 10,
        productCostTotal: "1200",
        returnCostPerOrder: "150",
        returnDeliveryFree: true,
      })
    );
  });

  it("desktop renders only the full variants table and edits every field", () => {
    exerciseVariantLayout("desktop");
  });

  it("tablet renders only the compact grouped variants table and edits every field", () => {
    setViewport(768);
    exerciseVariantLayout("tablet");
  });

  it("mobile renders only variant cards with 44px inputs and edits every field", () => {
    setViewport(390);
    exerciseVariantLayout("mobile");
  });

  it("saves a product to the independent catalog and returns to the products list", async () => {
    render(<LanguageProvider><ProductCreate /></LanguageProvider>);

    fireEvent.change(
      screen.getByPlaceholderText("مثال: تيشيرت قطن أساسي"),
      { target: { value: "حقيبة مستقلة" } }
    );
    fireEvent.click(screen.getAllByRole("button", { name: "حفظ المنتج" })[0]);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: "حقيبة مستقلة", status: "draft" })
    );
    expect(mocks.setLocation).toHaveBeenCalledWith("/products");
  });
});
