// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DirectCodOrderForm } from "./DirectCodOrderForm";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  mutate: vi.fn(),
  error: null as unknown,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orders: {
      createCod: {
        useMutation: (options: {
          onSuccess: (result: { orderNumber: string; total: string }) => void;
        }) => ({
          mutate: (input: unknown) => {
            mocks.mutate(input);
            if (!mocks.error) {
              options.onSuccess({
                orderNumber: "ABD-000123",
                total: "4800.00",
              });
            }
          },
          isPending: false,
          error: mocks.error,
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
  },
}));

describe("DirectCodOrderForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.error = null;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url === "string" && url.includes("ecotrack_bureaux")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve([
                {
                  code: "31",
                  name: "السانية",
                  wilayaLatin: "Oran",
                  communeLatin: "Sania",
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
                commune_name: "السانية",
                wilaya_code: "31",
                wilaya_name: "وهران",
              },
            ]),
        });
      })
    );
    vi.stubGlobal("open", mocks.open);
  });
  afterEach(() => cleanup());

  it("uses linked wilaya and commune selections, sends quantity, then shows confirmation without WhatsApp redirect", async () => {
    render(
      <DirectCodOrderForm
        productId={7}
        variantId={11}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    const nameInput = screen.getByPlaceholderText("الاسم واللقب");
    fireEvent.focus(nameInput);
    await waitFor(() =>
      expect(screen.getByRole("option", { name: /وهران/ })).toBeTruthy()
    );
    fireEvent.change(nameInput, {
      target: { value: "ليلى أحمد" },
    });
    fireEvent.change(screen.getByPlaceholderText("05xxxxxxxx"), {
      target: { value: "0550000000" },
    });
    fireEvent.change(screen.getByLabelText("الولاية"), {
      target: { value: "وهران" },
    });
    fireEvent.change(screen.getByLabelText("البلدية"), {
      target: { value: "السانية" },
    });
    fireEvent.click(screen.getByRole("button", { name: "زيادة الكمية" }));
    fireEvent.click(
      screen.getByRole("button", { name: "تأكيد الطلب والدفع عند الاستلام" })
    );
    expect(mocks.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        address: "السانية",
        lines: [{ productId: 7, variantId: 11, quantity: 2 }],
      })
    );
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    expect(mocks.open).not.toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "خروج" }).getAttribute("href")
    ).toBe("/");
  });

  it("renders the three legal page links under the order form", () => {
    const { container } = render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    for (const path of ["/store/privacy", "/store/terms", "/store/returns"]) {
      expect(container.querySelector(`a[href="${path}"]`)).toBeTruthy();
    }
  });

  it("defers wilaya JSON and bureaux until the form is interacted with", async () => {
    const fetchMock = vi.fn((url: unknown) =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve(
            typeof url === "string" && url.includes("ecotrack_bureaux")
              ? []
              : [
                  {
                    commune_name: "السانية",
                    wilaya_code: "31",
                    wilaya_name: "وهران",
                  },
                ]
          ),
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.focus(screen.getByPlaceholderText("الاسم واللقب"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0][0])).toContain("algeria_cities");
    fireEvent.click(screen.getByRole("button", { name: "إلى المكتب" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(call =>
          String(call[0]).includes("ecotrack_bureaux")
        )
      ).toBe(true)
    );
  });

  it("shows quantity tiers inside the form and toggles the chosen one", () => {
    const onSelectOffer = vi.fn();
    render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
        offerTiers={[
          {
            id: 5,
            description: "قطعتان",
            quantity: 2,
            price: "4000.00",
            compareAtPrice: "4800.00",
            maxUses: 0,
            usedCount: 0,
            freeDelivery: false,
          },
        ]}
        onSelectOffer={onSelectOffer}
      />
    );
    expect(screen.getByText("قطعتان")).toBeTruthy();
    expect(screen.getByText(/2 قطع/)).toBeTruthy();
    // The real price (2 × 2400) is shown struck through + the amount saved.
    expect(screen.getByText(/4.?800/)).toBeTruthy();
    expect(screen.getByText(/وفّر .*دج/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /قطعتان/ }));
    expect(onSelectOffer).toHaveBeenCalledWith(5);
  });

  it("badges a tier that carries free delivery", () => {
    render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="3000.00"
        maxQuantity={3}
        offerId={6}
        offerTiers={[
          {
            id: 6,
            description: "قطعتان بتوصيل مجاني",
            quantity: 2,
            price: "3000.00",
            compareAtPrice: "4000.00",
            maxUses: 0,
            usedCount: 0,
            freeDelivery: true,
          },
        ]}
      />
    );
    expect(screen.getByText("توصيل مجاني")).toBeTruthy();
    expect(
      screen.getByText("توصيل مجاني على هذا الطلب — لا تدفع أي رسوم توصيل.")
    ).toBeTruthy();
  });

  it("announces free delivery immediately for a free-delivery product", () => {
    render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
        productFreeDelivery
      />
    );
    expect(
      screen.getByText("توصيل مجاني على هذا الطلب — لا تدفع أي رسوم توصيل.")
    ).toBeTruthy();
  });

  it("locks the quantity to the chosen tier", () => {
    render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="4000.00"
        maxQuantity={3}
        offerId={5}
        offerTiers={[
          {
            id: 5,
            description: "قطعتان",
            quantity: 2,
            price: "4000.00",
            maxUses: 0,
            usedCount: 0,
            freeDelivery: false,
          },
        ]}
      />
    );
    expect(screen.getByText("2 قطع ضمن العرض المختار")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "زيادة الكمية" })).toBeNull();
  });

  it("shows an Arabic phone field error instead of raw Zod/tRPC JSON", () => {
    mocks.error = {
      message: JSON.stringify([
        {
          code: "custom",
          path: ["customerPhone"],
          message: "Invalid input: expected Algerian mobile number",
        },
      ]),
    };
    const { container } = render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    const phone = screen.getByPlaceholderText("05xxxxxxxx");
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/رقم الهاتف غير صالح/)).toBeTruthy();
    expect(container.textContent).not.toContain("customerPhone");
    expect(container.textContent).not.toContain("Invalid input");
    expect(container.textContent).not.toContain('"path"');
  });

  it("shows an Arabic quantity error instead of raw validation details", () => {
    mocks.error = {
      message: JSON.stringify([
        {
          code: "too_big",
          path: ["lines", 0, "quantity"],
          message: "Number must be less than or equal to 50",
        },
      ]),
    };
    const { container } = render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    expect(
      screen.getByText("الكمية المطلوبة غير متوفرة. الحد الأقصى 50 قطعة.")
    ).toBeTruthy();
    expect(container.textContent).not.toContain("lines");
    expect(container.textContent).not.toContain("too_big");
  });

  it("never leaks internal error details from the order mutation", () => {
    mocks.error = {
      message:
        "ER_BAD_FIELD_ERROR: Unknown column 'store_orders.foo' in 'field list'",
    };
    const { container } = render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    expect(
      screen.getByText("تعذر إتمام الطلب حاليًا. تحقق من بياناتك وحاول مرة أخرى.")
    ).toBeTruthy();
    expect(container.textContent).not.toContain("ER_BAD_FIELD_ERROR");
    expect(container.textContent).not.toContain("store_orders");
  });

  it("renders a banknote icon instead of a dollar-sign icon when thumbnail is missing or broken", () => {
    const { container, rerender } = render(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
      />
    );
    expect(container.querySelector(".lucide-circle-dollar-sign")).toBeNull();
    expect(container.querySelector(".lucide-banknote")).not.toBeNull();

    rerender(
      <DirectCodOrderForm
        productId={7}
        productTitle="حقيبة"
        price="2400.00"
        maxQuantity={3}
        productImageUrl="/missing-thumb.webp"
      />
    );
    const thumb = container.querySelector("img");
    expect(thumb).not.toBeNull();
    fireEvent(thumb!, new Event("error"));
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".lucide-circle-dollar-sign")).toBeNull();
    expect(container.querySelector(".lucide-banknote")).not.toBeNull();
  });
});
