import { describe, expect, it } from "vitest";
import { computeLandingPrice } from "./landingPrice";

describe("computeLandingPrice", () => {
  it("compares a confirmed comparison price without inventing one", () => {
    const result = computeLandingPrice({
      price: "2500",
      compareAtPrice: "3000",
      variants: [{ label: "M", price: "2500" }],
      deliverySetting: "500",
    });
    expect(result.available).toBe(true);
    expect(result.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "discount",
          label: "فرق سعر المقارنة",
          value: "500",
        }),
        expect.objectContaining({
          kind: "discount",
          label: "نسبة الخصم",
          value: "16.67%",
        }),
      ])
    );
    expect(result.allowedFrameworks).toContain("المقارنة المؤكدة");
    expect(result.summary.discountAmount).toBe("500");
    expect(result.summary.discountPercent).toBe("16.67%");
    expect(result.promptSection).toContain("500");
    expect(result.promptSection).toContain("16.67%");
  });

  it("lists variant unit prices and their difference", () => {
    const result = computeLandingPrice({
      price: "2500",
      variants: [
        { label: "M", price: "2500" },
        { label: "L", price: "2700" },
      ],
    });
    expect(result.allowedFrameworks).toContain("سلم الخيارات");
    const unitLine = result.lines.find(line => line.kind === "unitPrice");
    expect(unitLine?.detail).toContain("M: 2500");
    expect(unitLine?.detail).toContain("L: 2700");
    expect(
      result.lines.find(line => line.kind === "difference")?.value
    ).toBe("200");
    expect(result.summary.unitPrice).toBe("2500");
  });

  it("prices a bundle from its parts and discount", () => {
    const result = computeLandingPrice({
      price: "2500",
      bundles: [
        {
          name: "طقم",
          kind: "bundle",
          discountType: "percent",
          discountValue: "10",
          freeDelivery: false,
          items: [
            { quantity: 1, price: "1000", title: "قطعة 1" },
            { quantity: 1, price: "1000", title: "قطعة 2" },
          ],
        },
      ],
    });
    expect(result.allowedFrameworks).toContain("الحزمة");
    const bundleLine = result.lines.find(line => line.kind === "bundle");
    expect(bundleLine?.value).toBe("1800");
    expect(bundleLine?.detail).toContain("2000");
    expect(bundleLine?.detail).toContain("200");
    expect(result.summary.bundlePrices).toEqual([
      expect.objectContaining({ name: "طقم", price: "1800", originalTotal: "2000" }),
    ]);
    expect(result.promptSection).toContain("1800");
  });

  it("shows no invented number when the product price is missing", () => {
    const result = computeLandingPrice({
      price: null,
      compareAtPrice: "3000",
      variants: [{ label: "M", price: "2500" }],
      bundles: [
        {
          name: "طقم",
          kind: "bundle",
          discountType: "percent",
          discountValue: "10",
          freeDelivery: false,
          items: [
            { quantity: 1, price: "1000" },
            { quantity: 1, price: "1000" },
          ],
        },
      ],
    });
    expect(result.available).toBe(false);
    expect(result.missing).toContain("سعر المنتج");
    expect(result.summary.referencePrice).toBeNull();
    expect(result.allowedFrameworks).toEqual([]);
    expect(result.promptSection).not.toContain("3000");
    expect(result.promptSection).toContain("لا تظهر أي سعر");
  });

  it("excludes a bundle and an incomplete usage breakdown without numbers", () => {
    const result = computeLandingPrice({
      price: "2500",
      bundles: [
        {
          name: "مختم",
          kind: "bundle",
          discountType: "percent",
          discountValue: "10",
          freeDelivery: false,
          items: [{ quantity: 1, price: null }],
        },
      ],
      usage: { durationMonths: 6, usageCount: null },
    });
    expect(result.allowedFrameworks).not.toContain("الحزمة");
    expect(result.excludedFrameworks).toContain("الحزمة");
    expect(result.summary.bundlePrices).toEqual([]);
    expect(result.summary.usageCost).toBeNull();
    expect(result.forbiddenNotes.join(" ")).toContain("فلا تظهر برفها");
    expect(result.forbiddenNotes.join(" ")).toContain("لا تظهر كلفة نهار");
    expect(result.summary.bundlePrices).toEqual([]);
  });

  it("does not use a comparison price below the product price", () => {
    const result = computeLandingPrice({
      price: "3000",
      compareAtPrice: "2500",
    });
    expect(result.excludedFrameworks).toContain("المقارنة المؤكدة");
    expect(result.lines.some(line => line.kind === "discount")).toBe(false);
    expect(result.summary.discountAmount).toBeNull();
  });
});
