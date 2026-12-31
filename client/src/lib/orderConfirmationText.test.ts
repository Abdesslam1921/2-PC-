import { describe, it, expect } from "vitest";
import { buildOrderConfirmationTexts } from "./orderConfirmationText";

describe("buildOrderConfirmationTexts", () => {
  it("single product, paid delivery", () => {
    const result = buildOrderConfirmationTexts({
      storeName: "متجر تجريبي",
      deliveryMethod: "home",
      deliveryFee: "500",
      total: "2500",
      wilaya: "الجزائر",
      municipality: "باب الوادي",
      address: "شارع 1",
      customerName: "أحمد",
      items: [{ title: "قميص", variantLabel: "M", quantity: 2, unitPrice: "1000" }],
    });
    expect(result.message).toContain("متجر تجريبي");
    expect(result.message).toContain("2500 د.ج");
    expect(result.message).toContain("500 د.ج");
    expect(result.message).toContain("نأكد الطلب ونبعثوه؟");
    expect(result.callScript).toContain("نأكد الطلب ونبعثوه؟");
  });

  it("multiple products", () => {
    const result = buildOrderConfirmationTexts({
      storeName: "S",
      deliveryMethod: "office",
      deliveryFee: "0",
      total: "3000",
      wilaya: "وهران",
      municipality: "السانية",
      address: "حي 2",
      customerName: "ك",
      items: [
        { title: "A", variantLabel: null, quantity: 1, unitPrice: "1000" },
        { title: "B", variantLabel: "XL", quantity: 2, unitPrice: "1000" },
      ],
    });
    expect(result.message).toContain("- A × 1");
    expect(result.message).toContain("- B (XL) × 2");
    expect(result.message).toContain("مجاني");
  });

  it("missing address removes line and reports", () => {
    const result = buildOrderConfirmationTexts({
      storeName: "S",
      deliveryMethod: "home",
      deliveryFee: "300",
      total: "1300",
      wilaya: "الجزائر",
      municipality: "باب الوادي",
      address: "",
      customerName: "أ",
      items: [{ title: "P", quantity: 1, unitPrice: "1000" }],
    });
    expect(result.missingFields).toContain("العنوان");
    expect(result.message).not.toContain("undefined");
  });

  it("total exact", () => {
    const result = buildOrderConfirmationTexts({
      storeName: "S",
      deliveryMethod: "home",
      deliveryFee: "123.45",
      total: "999.99",
      wilaya: "أ",
      municipality: "ب",
      address: "ج",
      customerName: "د",
      items: [{ title: "P", quantity: 1, unitPrice: "876.54" }],
    });
    expect(result.message).toContain("999.99 د.ج");
    expect(result.callScript).toContain("999.99 د.ج");
  });
});
