import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The dashboard sidebar renders from `navigationGroups` (grouped paths), NOT
 * from `dashboardNavigation` directly. A nav entry that is missing from every
 * group is therefore invisible — which is exactly what happened with
 * «الفئات»: the page worked but the sidebar item never rendered.
 *
 * Labels are no longer literals in DashboardLayout.tsx — they come from the
 * Arabic shell dictionary, so the sub-navigation assertions read the dictionary
 * instead of the component source.
 */
const source = readFileSync(
  "client/src/components/DashboardLayout.tsx",
  "utf8"
);
const shellAr = readFileSync(
  "client/src/i18n/dictionaries/shell.ar.ts",
  "utf8"
);

const navPaths = [...source.matchAll(/path:\s*"(\/[a-z0-9-]+)"/g)].map(
  match => match[1]
);

const groupedPaths = [...source.matchAll(/paths:\s*\[([^\]]+)\]/g)].flatMap(
  match => [...match[1].matchAll(/"(\/[a-z0-9-]+)"/g)].map(inner => inner[1])
);

describe("dashboard sidebar navigation", () => {
  it("lists every nav entry inside a group (otherwise it never renders)", () => {
    const orphans = navPaths.filter(path => !groupedPaths.includes(path));
    expect(orphans, `مسارات بلا مجموعة: ${orphans.join(", ")}`).toEqual([]);
  });

  it("has a nav entry for every grouped path (otherwise the link renders nothing)", () => {
    // The sidebar renders `dashboardNavigation.find(entry => entry.path === p)`
    // for each grouped path, so a grouped path WITHOUT a nav entry silently
    // disappears — exactly how "العروض" went missing.
    const missing = groupedPaths.filter(path => !navPaths.includes(path));
    expect(missing, `مسارات بلا عنصر في القائمة: ${missing.join(", ")}`).toEqual(
      []
    );
  });

  it("keeps the categories and offers entries grouped next to products", () => {
    // The catalog group title is a dictionary key now; assert its paths are
    // still grouped together under that key.
    const catalogGroup = source.match(
      /title:\s*"shell\.dash\.group\.catalog",\s*paths:\s*\[([^\]]+)\]/
    );
    expect(catalogGroup?.[1]).toContain('"/products"');
    expect(catalogGroup?.[1]).toContain('"/categories"');
    expect(catalogGroup?.[1]).toContain('"/offers"');
    expect(catalogGroup?.[1]).toContain('"/call-center"');
  });

  it("has a route registered for every nav path", () => {
    const app = readFileSync("client/src/App.tsx", "utf8");
    for (const path of navPaths) {
      expect(app.includes(`path="${path}"`), `لا راوت لـ ${path}`).toBe(true);
    }
  });

  it("exposes sub-navigation for Orders, Products, Create, and Offers via the Arabic dictionary", () => {
    const labels = [
      "الطلبات العامة",
      "طلباتي",
      "الطلبات المتروكة",
      "المنتجات العامة",
      "المنتجات المادية",
      "المنتجات الرقمية",
      "إنشاء منتج مادي",
      "إنشاء منتج رقمي",
      "العروض العامة",
      "الباقات",
      "خصم الكمية",
      "عروض إضافية",
    ];
    for (const label of labels) {
      expect(shellAr, `بند فرعي مفقود من القاموس: ${label}`).toContain(label);
    }
    // The layout references keys, not raw literals.
    for (const key of [
      "shell.dash.nav.orders.general",
      "shell.dash.nav.products.general",
      "shell.dash.nav.offers.bundles",
    ]) {
      expect(source, `مفتاح مفقود في الهيكل: ${key}`).toContain(key);
    }
  });

  it("keeps the digital entry out of the main sidebar (moved under المنتجات)", () => {
    expect(navPaths).not.toContain("/digital-products");
    expect(source).not.toContain('path: "/digital-products"');
  });
});