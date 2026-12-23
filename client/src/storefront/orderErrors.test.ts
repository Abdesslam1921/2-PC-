import { TRPCClientError } from "@trpc/client";
import { describe, expect, it } from "vitest";
import { parseOrderError } from "./orderErrors";

function trpcError(message: string, data?: Record<string, unknown>) {
  return new TRPCClientError(message, {
    result: {
      error: {
        message,
        code: -32600,
        data: data ?? { code: "BAD_REQUEST", httpStatus: 400 },
      },
    },
  } as any);
}

function zodError(issues: Array<Record<string, unknown>>) {
  return trpcError(JSON.stringify(issues));
}

describe("parseOrderError", () => {
  it("maps a Zod phone issue to an Arabic field message without raw JSON", () => {
    const error = zodError([
      {
        code: "custom",
        path: ["customerPhone"],
        message: "Invalid input: expected Algerian mobile number",
      },
    ]);
    const result = parseOrderError(error, "cod");
    expect(result.customerPhone).toContain("رقم الهاتف غير صالح");
    expect(result.customerPhone).not.toContain("Invalid input");
    expect(result.customerPhone).not.toContain("path");
    expect(JSON.stringify(result)).not.toContain('"path"');
  });

  it("maps nested line quantity issues to an Arabic quantity message", () => {
    const result = parseOrderError(
      zodError([
        {
          code: "too_big",
          path: ["lines", 0, "quantity"],
          message: "Number must be less than or equal to 50",
        },
      ]),
      "cod"
    );
    expect(result.quantity).toContain("الحد الأقصى 50");
    expect(JSON.stringify(result)).not.toContain("lines");
  });

  it("maps an empty cart array to the empty-cart field error", () => {
    const result = parseOrderError(
      zodError([
        {
          code: "too_small",
          path: ["lines"],
          message: "Array must contain at least 1 element(s)",
        },
      ]),
      "cod"
    );
    expect(result.lines).toBe("السلة فارغة.");
  });

  it("maps digital checkout email validation to an Arabic field message", () => {
    const result = parseOrderError(
      zodError([
        {
          code: "invalid_format",
          path: ["customerEmail"],
          message: "Invalid email address",
        },
      ]),
      "digital"
    );
    expect(result.customerEmail).toContain("البريد الإلكتروني غير صالح");
    expect(JSON.stringify(result)).not.toContain("Invalid email");
  });

  it("supports legacy zod fieldErrors shape from error data", () => {
    const error = trpcError("bad request", {
      code: "BAD_REQUEST",
      httpStatus: 400,
      zodError: {
        formErrors: [],
        fieldErrors: {
          customerName: ["String must contain at least 2 character(s)"],
          "lines.0.quantity": ["Number must be less than or equal to 50"],
        },
      },
    });
    const result = parseOrderError(error, "cod");
    expect(result.customerName).toContain("اسمك الكامل");
    expect(result.quantity).toContain("الحد الأقصى 50");
  });

  it("maps a known server stock error to a safe Arabic quantity message", () => {
    const result = parseOrderError(
      trpcError("الكمية المطلوبة من «حقيبة عملية» غير متوفرة حاليًا."),
      "cod"
    );
    expect(result.quantity).toBe(
      "الكمية المطلوبة غير متوفرة حاليًا. عدّل الكمية أو اختر منتجًا آخر."
    );
    expect(JSON.stringify(result)).not.toContain("حقيبة عملية");
  });

  it("never leaks internal database or stack details", () => {
    const result = parseOrderError(
      trpcError(
        "ER_BAD_FIELD_ERROR: Unknown column 'store_orders.foo' in 'field list'"
      ),
      "cod"
    );
    expect(result.form).toBe(
      "تعذر إتمام الطلب حاليًا. تحقق من بياناتك وحاول مرة أخرى."
    );
    expect(JSON.stringify(result)).not.toContain("ER_BAD_FIELD_ERROR");
    expect(JSON.stringify(result)).not.toContain("store_orders");
  });

  it("falls back to a generic Arabic message for malformed JSON errors", () => {
    const result = parseOrderError(trpcError('[{"path":["x"],'), "digital");
    expect(result.form).toBe(
      "تعذر إتمام الطلب حاليًا. تحقق من بياناتك وحاول مرة أخرى."
    );
    expect(JSON.stringify(result)).not.toContain('"path"');
  });

  it("maps network failures without leaking the raw browser message", () => {
    const result = parseOrderError(new Error("Failed to fetch"), "cod");
    expect(result.form).toContain("تعذر الاتصال بالخادم");
    expect(JSON.stringify(result)).not.toContain("Failed to fetch");
  });
});
