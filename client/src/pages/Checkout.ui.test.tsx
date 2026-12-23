// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Checkout from "./Checkout";

const mocks = vi.hoisted(() => ({
  clearCart: vi.fn(),
  mutate: vi.fn(),
  setLocation: vi.fn(),
  digitalMode: false,
  codError: null as unknown,
  digitalError: null as unknown,
  publicConfig: null as null | {
    templateKey: string;
    config: { theme?: Record<string, unknown> };
  },
}));

vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    items: mocks.digitalMode
      ? [
          {
            lineId: "9-base",
            productId: 9,
            productKind: "digital",
            title: "دليل رقمي",
            price: "1200.00",
            quantity: 1,
          },
        ]
      : [
          {
            lineId: "7-11",
            productId: 7,
            variantId: 11,
            title: "حقيبة عملية",
            price: "4200.00",
            quantity: 2,
          },
        ],
    subtotal: 8400,
    itemCount: 2,
    clearCart: mocks.clearCart,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orders: {
      createCod: {
        useMutation: ({
          onSuccess,
        }: {
          onSuccess: (value: { orderNumber: string; total: string }) => void;
        }) => ({
          mutate: (input: unknown) => {
            mocks.mutate(input);
            if (!mocks.codError) {
              onSuccess({ orderNumber: "ABD-000012", total: "8400.00" });
            }
          },
          isPending: false,
          error: mocks.codError,
        }),
      },
    },
    digital: {
      createOrder: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
          error: mocks.digitalError,
        }),
      },
    },
    thankYou: {
      publicForProduct: {
        useQuery: () => ({
          data: {
            enabled: true,
            message: "تم إرسال طلبك بنجاح.",
            buttonText: "خروج",
            buttonUrl: "/",
          },
        }),
      },
    },
    storefront: {
      publicConfig: {
        useQuery: () => ({ data: mocks.publicConfig, isLoading: false }),
      },
    },
  },
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/store/checkout", mocks.setLocation],
}));

describe("Checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.digitalMode = false;
    mocks.codError = null;
    mocks.digitalError = null;
    mocks.publicConfig = null;
  });
  afterEach(() => cleanup());

  it("shows only email details for a digital checkout without shipping fields", () => {
    mocks.digitalMode = true;
    render(<Checkout />);
    expect(screen.getByText("بيانات التسليم الرقمي")).toBeTruthy();
    expect(screen.getByLabelText("البريد الإلكتروني")).toBeTruthy();
    expect(screen.queryByLabelText("الولاية")).toBeNull();
    expect(screen.queryByLabelText("العنوان بالتفصيل")).toBeNull();
    expect(screen.getByText("الدفع الإلكتروني")).toBeTruthy();
  });

  it("applies published template tokens to checkout, confirmation, and the thank-you dialog", () => {
    mocks.publicConfig = {
      templateKey: "bold",
      config: { theme: {} },
    };
    const { container } = render(<Checkout />);
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#F5B13D");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#0C2A26"
    );
    const submit = screen.getByRole("button", {
      name: /تأكيد الطلب والدفع عند الاستلام/,
    });
    expect(submit.className).toContain(
      "text-[var(--sf-color-primary-foreground,#FFFFFF)]"
    );
    const nameInput = screen.getByLabelText("الاسم الكامل");
    expect(nameInput.className).toContain(
      "border-[var(--sf-color-border,#E3E1D8)]"
    );
  });

  it("submits customer details as a cash-on-delivery order and confirms the saved order", () => {
    render(<Checkout />);
    fireEvent.change(screen.getByLabelText("الاسم الكامل"), {
      target: { value: "محمد أمين" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف"), {
      target: { value: "0550000000" },
    });
    fireEvent.change(screen.getByLabelText("الولاية"), {
      target: { value: "الجزائر" },
    });
    fireEvent.change(screen.getByLabelText("العنوان بالتفصيل"), {
      target: { value: "الحي الجديد، شارع 1" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /تأكيد الطلب والدفع عند الاستلام/ })
    );

    expect(mocks.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: "محمد أمين",
        customerPhone: "0550000000",
        wilaya: "الجزائر",
        lines: [{ productId: 7, variantId: 11, quantity: 2 }],
      })
    );
    expect(mocks.clearCart).toHaveBeenCalledOnce();
    expect(screen.getAllByText("ABD-000012").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "خروج" }).getAttribute("href")
    ).toBe("/");
  });

  it("shows an Arabic field error for an invalid phone without raw tRPC JSON", () => {
    mocks.codError = {
      message: JSON.stringify([
        {
          code: "custom",
          path: ["customerPhone"],
          message: "Invalid input: expected Algerian mobile number",
        },
      ]),
    };
    const { container } = render(<Checkout />);
    const phone = screen.getByPlaceholderText("05xxxxxxxx") as HTMLInputElement;
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/رقم الهاتف غير صالح/)).toBeTruthy();
    expect(container.textContent).not.toContain("customerPhone");
    expect(container.textContent).not.toContain("Invalid input");
    expect(container.textContent).not.toContain('"path"');
  });

  it("shows an Arabic quantity error when the cart quantity is unavailable", () => {
    mocks.codError = {
      message: JSON.stringify([
        {
          code: "too_big",
          path: ["lines", 0, "quantity"],
          message: "Number must be less than or equal to 50",
        },
      ]),
    };
    const { container } = render(<Checkout />);
    expect(screen.getByText(/الكمية المطلوبة غير متوفرة/)).toBeTruthy();
    expect(container.textContent).not.toContain("lines");
    expect(container.textContent).not.toContain("too_big");
  });

  it("shows a field-level Arabic email error on digital checkout", () => {
    mocks.digitalMode = true;
    mocks.digitalError = {
      message: JSON.stringify([
        {
          code: "invalid_format",
          path: ["customerEmail"],
          message: "Invalid email address",
        },
      ]),
    };
    const { container } = render(<Checkout />);
    const email = screen.getByPlaceholderText(
      "name@example.com"
    ) as HTMLInputElement;
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/البريد الإلكتروني غير صالح/)).toBeTruthy();
    expect(container.textContent).not.toContain("customerEmail");
    expect(container.textContent).not.toContain("Invalid email");
  });
});
