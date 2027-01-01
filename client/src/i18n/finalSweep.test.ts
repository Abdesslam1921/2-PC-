import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const keys = (src: string) =>
  [...src.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm)].map(m => m[1]);

const DICT_DIR = "client/src/i18n/dictionaries";
const dictionaryBases = readdirSync(DICT_DIR)
  .filter(f => f.endsWith(".ar.ts"))
  .map(f => f.replace(/\.ar\.ts$/, ""))
  .filter(name => name !== "index");

describe("all dictionaries have identical key sets in ar/en/fr", () => {
  for (const base of dictionaryBases) {
    it(`${base} dictionary keys match across the three languages`, () => {
      const ar = keys(read(`${DICT_DIR}/${base}.ar.ts`));
      const en = keys(read(`${DICT_DIR}/${base}.en.ts`));
      const fr = keys(read(`${DICT_DIR}/${base}.fr.ts`));
      expect(ar.length).toBeGreaterThan(0);
      expect(en).toEqual(ar);
      expect(fr).toEqual(ar);
      expect(new Set(ar).size).toBe(ar.length);
    });
  }
});

describe("merchant-facing dictionaries use approved terminology", () => {
  for (const base of dictionaryBases) {
    it(`${base} dictionaries contain no Connecteurs or الموصلات value`, () => {
      for (const locale of ["ar", "en", "fr"]) {
        const src = read(`${DICT_DIR}/${base}.${locale}.ts`);
        expect(src).not.toContain("Connecteurs");
        expect(src).not.toContain("CONNECTEURS");
        expect(src).not.toContain("الموصلات");
      }
    });
  }
});

describe("merchant UI has no hardcoded Arabic outside documented exceptions", () => {
  const ARABIC = /[\u0600-\u06FF]/;
  const customerPages = new Set([
    "SaasLanding.tsx",
    "ProductLanding.tsx",
    "BundleLanding.tsx",
    "Checkout.tsx",
    "CartView.tsx",
    "StorePublic.tsx",
    "StoreCategory.tsx",
    "LegalPage.tsx",
  ]);
  const customerComponents = new Set([
    "DirectCodOrderForm.tsx",
    "MessageOrderWidget.tsx",
    "DigitalOrderForm.tsx",
    "ProductGallery.tsx",
    "StoreHeader.tsx",
    "StoreFooter.tsx",
    "CheckoutUpsellPopup.tsx",
    "FloatingChatbot.tsx",
    "SharkCodExitPopup.tsx",
    "OrderTrackingBox.tsx",
    "ThankYouPopup.tsx",
    "ContactBar.tsx",
    "ContentGuard.tsx",
    "StoreLegalInfo.tsx",
    "StorePublicSettingsContext.tsx",
  ]);

  const files: string[] = [];
  for (const f of readdirSync("client/src/pages")) {
    if (!/\.(tsx|ts)$/.test(f) || /\.test\./.test(f)) continue;
    if (customerPages.has(f)) continue;
    files.push(`client/src/pages/${f}`);
  }
  for (const f of readdirSync("client/src/components")) {
    if (!/\.tsx$/.test(f) || /\.test\./.test(f)) continue;
    if (customerComponents.has(f)) continue;
    files.push(`client/src/components/${f}`);
  }
  for (const dir of ["editor", "builder", "template-editor"]) {
    for (const f of readdirSync(`client/src/storefront/${dir}`)) {
      if (!/\.(tsx|ts)$/.test(f) || /\.test\./.test(f)) continue;
      files.push(`client/src/storefront/${dir}/${f}`);
    }
  }
  files.push("client/src/lib/imageUpload.ts");

  const exceptions: Record<string, { ranges?: Array<[string, string]>; patterns?: RegExp[] }> = {
    "client/src/pages/Connecteurs.tsx": {
      ranges: [
        ["const cards: Card[] = [", "const emptyPixel"],
        ["const emptyForm = (): Form", "const emptyForms ="],
      ],
      patterns: [
        /form\.sharkTitle \|\|/,
        /form\.sharkDescriptionBefore \|\|/,
        /"يمكنك الاستفادة من تخفيض خاص"/,
        /"هذا التخفيض لن يظهر لك مرة أخرى"/,
        /form\.sharkButtonText \|\|/,
        /"الاستفادة من هذا التخفيض"/,
        /<Phone className="size-4" \/> اتصال/,
        /^\s*شكرًا لك\s*$/,
        /"تم إرسال طلبك بنجاح، سنتصل بك قريبًا\."/,
        /"تم إرسال طلبك بنجاح، سنتصل بك في أقرب وقت\."/,
        /form\.thankYouButtonText \|\| "خروج"/,
        /form\.trackTitle \|\|/,
        /form\.trackHint \|\|/,
        /"أرسل رقم طلبك وسنرد عليك مباشرة…"/,
        /form\.trackCta \|\|/,
        /form\.messageOrderTitle \|\|/,
        /"مرحبًا! يمكنك إرسال طلبك الآن عبر هذه النافذة\."\}/,
        /<b>(الاسم|الهاتف|الولاية|العنوان|الرسالة):<\/b>/,
        /form\.messageOrderButtonText \|\|/,
        /<b>الزبون:<\/b>/,
        /<b>AI:<\/b>/,
        /^\s*الآن\.\s*$/,
        /label: `رقم الدعم/,
      ],
    },
    "client/src/pages/Delivery.tsx": {
      patterns: [/\["true", "1", "yes", "نعم"\]/, /`مكتب \$\{rate\.wilayaName\}`/],
    },
    "client/src/pages/ProductCreate.tsx": {
      patterns: [
        /const initialColors = \["أسود", "أبيض"\];/,
        /productType: productKind === "digital" \? "منتج رقمي" : "",/,
        /variant\.(color|size) === "الخيار الافتراضي"/,
      ],
    },
    "client/src/pages/FunnelAiSetup.tsx": {
      patterns: [/<option value="حسب الولاية">/],
    },
    "client/src/pages/FunnelImportSetup.tsx": {
      patterns: [
        /label="اطلب الآن · الدفع عند الاستلام"/,
        /<option value="حسب الولاية">/,
      ],
    },
    "client/src/storefront/template-editor/CategoryImagesEditor.tsx": {
      patterns: [/name: "فئة جديدة"/],
    },
    "client/src/storefront/template-editor/HeroSlidesEditor.tsx": {
      patterns: [/name: "شريحة جديدة"/, /ctaLabel: "تسوّق الآن"/],
    },
    "client/src/pages/LandingPreview.tsx": {
      patterns: [
        /alt="مشهد إعلاني مولد للمنتج"/,
        /اخترت: \{commitChoice\}/,
        /^\s*تغيير\s*$/,
        /خطوة سريعة قبل تأكيد الطلب/,
        /اختيارك يجهّز طلبك فقط/,
        /^\s*اختر الخيار\s*$/,
        /"الخيار الأساسي"/,
        /أجب على السؤال أعلاه ليظهر نموذج تأكيد الطلب مباشرة/,
        /جارٍ تجهيز نموذج الطلب…/,
        /"أكّد طلبك"/,
        /"اختر خيارك للطلب"/,
        /"اطلب الآن · الدفع عند الاستلام"/,
      ],
    },
    "client/src/pages/Orders.tsx": {
      patterns: [/const listSeparator = \(locale: string\) => \(locale === "ar" \? "، " : ", "\);/],
    },
  };

  for (const file of files) {
    it(`${file} has no hardcoded Arabic UI text outside documented exceptions`, () => {
      let src = read(file);
      const ex = exceptions[file];
      const lines = src.split(/\r?\n/);
      const skip = new Set<number>();
      if (ex?.ranges) {
        for (const [startMarker, endMarker] of ex.ranges) {
          const start = lines.findIndex(l => l.includes(startMarker));
          const end = lines.findIndex((l, i) => i > start && l.includes(endMarker));
          if (start >= 0 && end > start) {
            for (let i = start; i < end; i++) skip.add(i);
          }
        }
      }
      const offenders: string[] = [];
      for (let i = 0; i < lines.length; i++) {
        if (skip.has(i)) continue;
        const line = lines[i];
        if (!ARABIC.test(line)) continue;
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
        if (ex?.patterns?.some(rx => rx.test(line))) continue;
        offenders.push(`${i + 1}: ${trimmed.slice(0, 90)}`);
      }
      expect(
        offenders,
        `Arabic UI text left in ${file}:\n${offenders.join("\n")}`
      ).toEqual([]);
    });
  }
});
