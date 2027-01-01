import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function source(relativePath: string) {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8"
  );
}

describe("dashboard route contracts", () => {
  it("registers the Arabic management screens and the future storefront flow", () => {
    const app = source("./App.tsx");
    [
      "/",
      "/products",
      "/funnels",
      "/orders",
      "/customers",
      "/settings",
      "/store",
      "/store/cart",
      "/store/checkout",
    ].forEach(path => {
      expect(app).toContain(`path=\"${path}\"`);
    });
  });

  it("registers the product creation route and the required catalog form sections", () => {
    expect(source("./App.tsx")).toContain('path="/products/create"');
    const productCreate = source("./pages/ProductCreate.tsx");
    const productsDict = source("./i18n/dictionaries/products.ar.ts");
    [
      "معلومات المنتج",
      "صور المنتج والمتغيرات",
      "التسعير",
      "المتغيرات",
      "المخزون",
      "السعر قبل التخفيض",
      "السعر بعد التخفيض",
      "تنبيه عند انخفاض الكمية",
    ].forEach(label => {
      expect(productsDict).toContain(label);
    });
    [
      "products.create.infoTitle",
      "products.form.imagesTitle",
      "products.form.pricingTitle",
      "products.form.variantsSectionTitle",
      "products.variant.col.stock",
      "products.form.priceBefore",
      "products.form.priceAfter",
      "products.form.lowStockAlert",
    ].forEach(key => {
      expect(productCreate).toContain(key);
    });
  });

  it("registers the AI funnel setup route and its required configuration sections", () => {
    expect(source("./App.tsx")).toContain('path="/funnels/ai"');
    const setup = source("./pages/FunnelAiSetup.tsx");
    const dict = source("./i18n/dictionaries/funnels.ar.ts");
    [
      "اختر المنتج",
      "اختر إطار العمل",
      "اختر طول الصفحة",
      "اختر اللغة واللهجة",
      "مواصفات الكتابة المخصصة",
    ].forEach(label => {
      expect(dict).toContain(label);
    });
    [
      "funnelAi.chooseProduct",
      "funnelAi.chooseFramework",
      "funnelAi.chooseLength",
      "funnelAi.chooseLocale",
      "funnelAi.notesLabel",
    ].forEach(key => {
      expect(setup).toContain(key);
    });
  });

  it("registers the imported-design funnel route and its multistep setup sections", () => {
    expect(source("./App.tsx")).toContain('path="/funnels/import"');
    const setup = source("./pages/FunnelImportSetup.tsx");
    const dict = source("./i18n/dictionaries/funnelimport.ar.ts");
    const funnelDict = source("./i18n/dictionaries/funnels.ar.ts");
    [
      "استيراد تصميمك",
      "الإعدادات الافتراضية",
      "العملة وطريقة الدفع",
      "تفاصيل صفحة الهبوط",
    ].forEach(label => {
      expect(dict).toContain(label);
    });
    expect(funnelDict).toContain("اختر المنتج");
    [
      "fi.stage.import",
      "funnelAi.chooseProduct",
      "fi.stage.defaults",
      "fi.stage.payment",
      "fi.stage.details",
    ].forEach(key => {
      expect(setup).toContain(key);
    });
  });

  it("keeps the required navigation labels translated in the shell dictionary", () => {
    const layout = source("./components/DashboardLayout.tsx");
    const dict = source("./i18n/dictionaries/shell.ar.ts");
    [
      "نظرة عامة",
      "المنتجات",
      "الفانل",
      "الطلبات",
      "العملاء",
      "الإعدادات",
      "تسجيل الدخول",
      "تسجيل الخروج",
    ].forEach(label => {
      expect(dict, `كلمة مفقودة من القاموس: ${label}`).toContain(label);
    });
    // The layout must not hardcode them; they come through t() keys.
    [
      "نظرة عامة",
      "الطلبات",
      "العملاء",
      "تسجيل الدخول",
      "تسجيل الخروج",
    ].forEach(label => {
      expect(layout, `نص مباشر في الهيكل: ${label}`).not.toContain(label);
    });
  });

  it("keeps the mobile navigation open and close controls keyboard-accessible", () => {
    const layout = source("./components/DashboardLayout.tsx");
    expect(layout).toContain(
      "<Sheet open={mobileOpen} onOpenChange={setMobileOpen}>"
    );
    expect(layout).toContain("<SheetTrigger asChild>");
    expect(layout).toContain('side={locale === "ar" ? "right" : "left"}');
    expect(layout).toContain("<SheetClose asChild>");
    expect(layout).toContain("onNavigate={() => setMobileOpen(false)}");
    expect(layout).toContain('aria-label={t("shell.dash.header.openMenu")}');
    expect(layout).toContain('aria-label={t("shell.dash.header.closeMenu")}');
  });

  it("keeps the dashboard sections inside an independently scrollable container", () => {
    const layout = source("./components/DashboardLayout.tsx");
    expect(layout).toContain(
      "dashboard-nav-scrollbar min-h-0 flex-1 overflow-y-auto"
    );
  });
});

describe("AI Media Buying contracts", () => {
  it("exposes Meta OAuth connection and guarded campaign execution", () => {
    const page = source("./pages/MediaBuying.tsx");
    const dict = source("./i18n/dictionaries/reports.ar.ts");
    [
      "ربط حساب Meta عبر Facebook",
      "أوافق على مراجعة خطة التنفيذ",
      "Page ID",
      "Image Hash",
      "أوافق على إنشاء الحملة",
      "سجّل الدخول لربط Meta",
    ].forEach(label => expect(dict).toContain(label));
    [
      "media.mcp.connect",
      "media.gate.approve",
      "media.preview.pageId",
      "media.preview.imageHash",
      "media.preview.confirmPhrase",
      "media.mcp.loginToConnect",
      "startOAuth.mutate()",
      "execute.mutate",
      "enabled: auth.isAuthenticated",
    ].forEach(key => expect(page).toContain(key));
  });
});

describe("presentation-state contracts", () => {
  it("keeps the management empty states explicit without وصف الكتالوج بأنه تجريبي", () => {
    expect(source("./pages/Products.tsx")).toContain(
      "products.empty.title.all"
    );
    expect(source("./i18n/dictionaries/products.ar.ts")).toContain(
      "لا توجد منتجات بعد"
    );
    expect(source("./pages/Orders.tsx")).toContain("orders.empty.none");
    expect(
      source("i18n/dictionaries/orders.ar.ts")
    ).toContain("لا توجد طلبات بعد");
    expect(source("./pages/Customers.tsx")).toContain(
      "customers.empty.title"
    );
    expect(source("./i18n/dictionaries/customers.ar.ts")).toContain(
      "لا يوجد عملاء مسجّلون حتى الآن"
    );
    expect(source("./config/store.ts")).toContain("الكتالوج الخاص بالموقع");
  });

  it("keeps the catalog, cart, and checkout connected to the independent storefront journey", () => {
    const storefront =
      source("./storefront/ModernStorefront.tsx") +
      source("./pages/CartView.tsx");
    [
      "products.publicList",
      "منتجات مميزة",
      "سلتك فارغة",
      "مراجعة الطلب",
    ].forEach(label => {
      expect(storefront).toContain(label);
    });
  });
});

describe("storefront entry contract", () => {
  it("opens the storefront preview in a new tab from the sidebar", () => {
    const layout = source("./components/DashboardLayout.tsx");
    expect(layout).toContain('window.open("/store"');
    expect(layout).toContain("shell.dash.sidebar.openStoreTitle");
  });
});
