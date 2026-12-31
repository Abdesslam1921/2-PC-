import { describe, expect, it } from "vitest";
import { BUYER_CHAT_RULES } from "./chatbot";

describe("buyer chat skill rules", () => {
  it("requires a direct answer, an upfront price, objection handling, and safe limits", () => {
    expect(BUYER_CHAT_RULES).toContain("أول جملة");
    expect(BUYER_CHAT_RULES).toContain("السعر يقال واضح من الأول");
    expect(BUYER_CHAT_RULES).toContain("فكك الاعتراض");
    expect(BUYER_CHAT_RULES).toContain("خطوة صغيرة وحدة");
    expect(BUYER_CHAT_RULES).toContain("ولخص الطلب قبل التأكيد");
    expect(BUYER_CHAT_RULES).toContain("إذا تردد مرتين");
    expect(BUYER_CHAT_RULES).toContain("سياسة غير محفوظة");
    expect(BUYER_CHAT_RULES).toContain("بلا عدّاد");
    expect(BUYER_CHAT_RULES).toContain("طلب إنسان");
  });
});
