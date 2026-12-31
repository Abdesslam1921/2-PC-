import { describe, expect, it } from "vitest";
import {
  MEDIA_AUDIT_SYSTEM_PROMPT,
  MEDIA_LAUNCH_SYSTEM_PROMPT,
} from "./mediaBuyingAi";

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

  it("requires prelaunch checks, three distinct angles, and one-variable changes", () => {
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("قبل أي إطلاق تحقق");
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("ثلاث زوايا إبداعية مختلفة");
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("ABO");
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("CBO");
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("تغيير واحد في كل مرة");
    expect(MEDIA_LAUNCH_SYSTEM_PROMPT).toContain("بلا إطلاق أو صرف بلا موافقة التاجر");
  });
});
