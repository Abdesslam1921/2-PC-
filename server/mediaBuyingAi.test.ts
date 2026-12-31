import { describe, expect, it } from "vitest";
import { MEDIA_AUDIT_SYSTEM_PROMPT } from "./mediaBuyingAi";

describe("media buying audit prompt", () => {
  it("orders the leak stages and keeps decision authority with the merchant", () => {
    const order = [
      "1) الإعلان لا يوقف",
      "2) النقرات غالية",
      "3) النقرات تجي والطلبات لا",
      "4) الطلبات تجي والتأكيد ضعيف",
      "5) التأكيد مليح والتوصيل ضعيف",
    ];
    let cursor = -1;
    for (const stage of order) {
      const position = MEDIA_AUDIT_SYSTEM_PROMPT.indexOf(stage);
      expect(position).toBeGreaterThan(cursor);
      cursor = position;
    }
    expect(MEDIA_AUDIT_SYSTEM_PROMPT).toContain("إذا البيانات ناقصة");
    expect(MEDIA_AUDIT_SYSTEM_PROMPT).toContain("تجربة تالية وحدة");
    expect(MEDIA_AUDIT_SYSTEM_PROMPT).toContain("لا إيقاف ولا إطلاق بلا قرار التاجر");
    expect(MEDIA_AUDIT_SYSTEM_PROMPT).toContain("اقتراح زيادة ميزانية لحملة تسربها في الصفحة");
  });
});
