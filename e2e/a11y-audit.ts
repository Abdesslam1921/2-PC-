/**
 * Accessibility audit for the product page + COD form.
 *
 * Automated DOM checks (names, labels, headings, landmarks, duplicate ids,
 * dangling aria refs, images, toggle semantics, dialog names), CDP AX-tree
 * name check, plus a real keyboard walkthrough (Tab through every focusable
 * control, focus indicator, Enter/Space activation, form validation focus).
 *
 * Usage:
 *   pnpm exec tsx e2e/a11y-audit.ts [--build] [--label after]
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { chromium, type Browser } from "playwright";
import { E2E_PORT, ROOT, STOREFRONT_HOST, databaseUrl } from "./config";
import {
  checksumStore1,
  cleanupE2eData,
  createOwner,
  createProductFixture,
  createStoreFixture,
  execSql,
  verifyCleanup,
} from "./db";
import { createHeavyPngBuffer } from "./fixtures";
import { runProductionBuild, startServer, type ServerHandle } from "./server";

type Violation = {
  rule: string;
  detail: string;
};

function parseArgs() {
  const args = process.argv.slice(2);
  return {
    build: args.includes("--build"),
    label:
      args[args.indexOf("--label") + 1] && args.includes("--label")
        ? args[args.indexOf("--label") + 1]
        : "audit",
  };
}

async function main() {
  const args = parseArgs();
  const conn = mysql.createPool({
    uri: databaseUrl(),
    waitForConnections: true,
    connectionLimit: 4,
  });
  let server: ServerHandle | undefined;
  let browser: Browser | undefined;
  let ownerId: number | undefined;
  let storeId: number | undefined;
  try {
    const checksumBefore = await checksumStore1(conn);
    const owner = await createOwner(conn);
    ownerId = owner.id;
    const store = await createStoreFixture(
      conn,
      owner.id,
      `a11y-${args.label}`,
      "A11y Audit Store"
    );
    storeId = store.id;
    const image = await (
      await import("../server/media/imageStore")
    ).processAndStoreImage(await createHeavyPngBuffer(), {
      prefix: `products/${owner.id}`,
      fileName: "audit-product",
    });
    const productId = await createProductFixture(conn, store, {
      title: "منتج اختبار الوصولية",
      price: "2500.00",
      inventory: 20,
      imageUrl: image.url,
      imageStorageKey: image.storageKey,
    });
    await execSql(
      conn,
      `INSERT INTO store_product_images (productId, storageKey, url, altText, position)
       VALUES (?, ?, ?, ?, 1)`,
      [productId, image.storageKey, image.url, "منتج اختبار الوصولية - صورة ثانية"]
    );
    await execSql(
      conn,
      `INSERT INTO store_product_variants
         (productId, color, size, price, stock, available, lowStockThreshold, showStockThreshold)
       VALUES (?, 'أسود', 'متوسط', '2500.00', 10, 1, 5, 0),
              (?, 'أبيض', 'كبير', '2600.00', 10, 1, 5, 0)`,
      [productId, productId]
    );

    if (args.build) {
      runProductionBuild(ROOT, { priorityHigh: false, label: "a11y-audit" });
    }
    server = await startServer({
      mode: "production",
      port: E2E_PORT,
      entry: path.join(ROOT, "dist", "index.js"),
      cwd: ROOT,
      label: "a11y-prod",
    });
    const url = `${STOREFRONT_HOST(store.slug)}/p/${productId}`;
    browser = await chromium.launch({
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP *.localtest.me 127.0.0.1, MAP localtest.me 127.0.0.1",
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "ar-DZ",
    });
    const page = await context.newPage();
    await page.addInitScript({
      content:
        "window.__name = window.__name || ((target, value) => Object.defineProperty(target, 'name', { value, configurable: true }));",
    });
    await page.goto(url, { waitUntil: "load", timeout: 120_000 });
    await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
    await page.getByText("منتج اختبار الوصولية", { exact: false }).first().waitFor();
    await page.waitForTimeout(500);

    const violations: Violation[] = [];
    const push = (rule: string, detail: string) => violations.push({ rule, detail });

    const dom = await page.evaluate(() => {
      const text = (el: Element | null) =>
        (el?.textContent ?? "").replace(/\s+/g, " ").trim();
      const accessibleName = (el: Element) => {
        const aria = el.getAttribute("aria-label")?.trim();
        if (aria) return aria;
        const labelledBy = el.getAttribute("aria-labelledby");
        if (labelledBy) {
          const joined = labelledBy
            .split(/\s+/)
            .map(id => document.getElementById(id))
            .filter(Boolean)
            .map(node => text(node))
            .join(" ")
            .trim();
          if (joined) return joined;
        }
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement
        ) {
          const labels = el.labels ? Array.from(el.labels).map(label => text(label)).join(" ") : "";
          if (labels.trim()) return labels.trim();
        }
        const content = text(el);
        if (content) return content;
        const title = el.getAttribute("title")?.trim();
        if (title) return title;
        const img = el.querySelector("img[alt]");
        if (img) {
          const alt = img.getAttribute("alt")?.trim();
          if (alt) return alt;
        }
        return "";
      };
      const isVisible = (el: Element) => {
        if (!(el instanceof HTMLElement)) return false;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const describe = (el: Element) => {
        const id = el.id ? `#${el.id}` : "";
        const name = accessibleName(el).slice(0, 50);
        return `${el.tagName.toLowerCase()}${id}${name ? ` "${name}"` : ""}`;
      };

      const result: {
        lang: string;
        dir: string;
        title: string;
        h1Count: number;
        headings: string[];
        headingJumps: string[];
        landmarks: { header: number; main: number; footer: number };
        landmarksCount: number;
        unnamedInteractives: string[];
        unlabeledFields: string[];
        imagesWithoutAlt: string[];
        duplicateIds: string[];
        danglingAriaRefs: string[];
        togglesWithoutPressed: string[];
        accordionsWithoutControls: string[];
        unnamedDialogs: string[];
        focusableCount: number;
      } = {
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        title: document.title,
        h1Count: document.querySelectorAll("h1").length,
        headings: [] as string[],
        headingJumps: [] as string[],
        landmarks: {
          header: document.querySelectorAll("header").length,
          main: document.querySelectorAll("main").length,
          footer: document.querySelectorAll("footer").length,
        },
        landmarksCount: 0,
        unnamedInteractives: [],
        unlabeledFields: [],
        imagesWithoutAlt: [],
        duplicateIds: [],
        danglingAriaRefs: [],
        togglesWithoutPressed: [],
        accordionsWithoutControls: [],
        unnamedDialogs: [],
        focusableCount: 0,
      };
      result.landmarksCount =
        result.landmarks.header + result.landmarks.main + result.landmarks.footer;

      let previous = 0;
      for (const heading of Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6"))) {
        if (!isVisible(heading)) continue;
        const level = Number(heading.tagName.slice(1));
        result.headings.push(`h${level}: ${text(heading).slice(0, 60)}`);
        if (previous && level > previous + 1) {
          result.headingJumps.push(`h${previous} -> h${level}: ${text(heading).slice(0, 40)}`);
        }
        if (!previous || level <= previous) previous = level;
        else previous = level;
      }

      for (const el of Array.from(
        document.querySelectorAll("button, a[href], [role='button'], [role='link']")
      )) {
        if (!isVisible(el)) continue;
        if (el.getAttribute("aria-hidden") === "true") continue;
        if ((el as HTMLButtonElement).disabled) continue;
        if (!accessibleName(el)) result.unnamedInteractives.push(describe(el));
      }

      for (const el of Array.from(
        document.querySelectorAll("input, select, textarea")
      )) {
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement))
          continue;
        if (el.type === "hidden") continue;
        if (!isVisible(el)) continue;
        if (el.getAttribute("aria-hidden") === "true") continue;
        const labels = el.labels
          ? Array.from(el.labels).map(label => text(label)).join(" ").trim()
          : "";
        const aria =
          el.getAttribute("aria-label")?.trim() ||
          el.getAttribute("aria-labelledby")?.trim() ||
          el.getAttribute("title")?.trim();
        if (!labels && !aria) {
          result.unlabeledFields.push(
            `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} name="${el.getAttribute("name") ?? ""}"`
          );
        }
      }

      for (const img of Array.from(document.querySelectorAll("img"))) {
        if (!isVisible(img)) continue;
        if (!img.hasAttribute("alt")) {
          result.imagesWithoutAlt.push((img.getAttribute("src") ?? "").slice(0, 80));
        }
      }

      const ids = new Map<string, number>();
      for (const el of Array.from(document.querySelectorAll("[id]"))) {
        const id = el.id;
        if (!id) continue;
        ids.set(id, (ids.get(id) ?? 0) + 1);
      }
      for (const [id, count] of ids) {
        if (count > 1) result.duplicateIds.push(`${id} x${count}`);
      }

      for (const el of Array.from(document.querySelectorAll("[aria-labelledby],[aria-describedby],[aria-controls]"))) {
        for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
          const value = el.getAttribute(attr);
          if (!value) continue;
          for (const id of value.split(/\s+/)) {
            if (id && !document.getElementById(id)) {
              result.danglingAriaRefs.push(`${describe(el)} ${attr}->${id}`);
            }
          }
        }
      }

      const deliveryFieldset = Array.from(document.querySelectorAll("fieldset")).find(
        fieldset => text(fieldset.querySelector("legend")).includes("طريقة التوصيل")
      );
      if (deliveryFieldset) {
        for (const button of Array.from(deliveryFieldset.querySelectorAll("button"))) {
          if (!button.hasAttribute("aria-pressed")) {
            result.togglesWithoutPressed.push(`delivery: ${describe(button)}`);
          }
        }
      }
      for (const button of Array.from(document.querySelectorAll("button[aria-expanded]"))) {
        if (!button.hasAttribute("aria-controls")) {
          result.accordionsWithoutControls.push(describe(button));
        }
      }
      const ariaPressedButtons = Array.from(document.querySelectorAll("button.btn-press"));
      for (const button of ariaPressedButtons) {
        const name = accessibleName(button);
        if (
          (name === "أسود · متوسط" || name === "أبيض · كبير") &&
          !button.hasAttribute("aria-pressed")
        ) {
          result.togglesWithoutPressed.push(`variant: ${describe(button)}`);
        }
      }
      for (const dialog of Array.from(document.querySelectorAll("[role='dialog'],[role='alertdialog']"))) {
        if (!isVisible(dialog)) continue;
        if (!accessibleName(dialog)) result.unnamedDialogs.push(describe(dialog));
      }

      // Mark every visible enabled focusable element for the keyboard walk.
      const focusable = Array.from(
        document.querySelectorAll(
          "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])"
        )
      ).filter((el): el is HTMLElement => {
        if (!(el instanceof HTMLElement)) return false;
        if (!isVisible(el)) return false;
        if (el.getAttribute("aria-hidden") === "true") return false;
        if (el.hasAttribute("disabled")) return false;
        if (el.tabIndex < 0) return false;
        return true;
      });
      focusable.forEach((el, index) => {
        el.setAttribute("data-a11y-focus-id", String(index));
      });
      result.focusableCount = focusable.length;
      return result;
    });

    if (dom.lang !== "ar") push("html-lang", `lang=${dom.lang || "(empty)"}`);
    if (dom.dir !== "rtl") push("html-dir", `dir=${dom.dir || "(empty)"}`);
    if (!dom.title.trim()) push("title", "empty document title");
    if (dom.h1Count !== 1) push("h1-count", `h1 count=${dom.h1Count}`);
    if (dom.landmarks.main !== 1) push("main-landmark", `main count=${dom.landmarks.main}`);
    if (dom.landmarks.header < 1) push("header-landmark", "no header");
    if (dom.landmarks.footer < 1) push("footer-landmark", "no footer");
    for (const jump of dom.headingJumps) push("heading-order", jump);
    for (const item of dom.unnamedInteractives) push("unnamed-interactive", item);
    for (const item of dom.unlabeledFields) push("unlabeled-field", item);
    for (const item of dom.imagesWithoutAlt) push("img-without-alt", item);
    for (const item of dom.duplicateIds) push("duplicate-id", item);
    for (const item of dom.danglingAriaRefs) push("dangling-aria-ref", item);
    for (const item of dom.togglesWithoutPressed) push("toggle-without-aria-pressed", item);
    for (const item of dom.accordionsWithoutControls) push("accordion-without-controls", item);
    for (const item of dom.unnamedDialogs) push("unnamed-dialog", item);

    // CDP accessibility tree: interactive nodes must carry an accessible name.
    const client = await context.newCDPSession(page);
    await client.send("Accessibility.enable");
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    const interactiveRoles = new Set([
      "button",
      "link",
      "textbox",
      "combobox",
      "checkbox",
      "radio",
      "switch",
      "tab",
      "menuitem",
    ]);
    const axUnnamed: string[] = [];
    for (const node of nodes as Array<{
      role?: { value?: string };
      name?: { value?: string };
      ignored?: boolean;
      properties?: Array<{ name: string; value: { value?: unknown } }>;
    }>) {
      if (node.ignored) continue;
      const role = node.role?.value ?? "";
      if (!interactiveRoles.has(role)) continue;
      const name = (node.name?.value ?? "").trim();
      if (!name) {
        axUnnamed.push(`${role} (backendDOMNodeId=${(node as { backendDOMNodeId?: number }).backendDOMNodeId ?? "?"})`);
      }
    }
    for (const item of axUnnamed) push("ax-unnamed-node", item);

    // Keyboard walkthrough: Tab through everything, verify reachability + focus ring.
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      document.body.setAttribute("tabindex", "-1");
      document.body.focus();
      document.body.removeAttribute("tabindex");
    });
    const reached = new Set<string>();
    const focusNoRing: string[] = [];
    const tabSequence: string[] = [];
    for (let step = 0; step < 200; step += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const outlineVisible =
          cs.outlineStyle !== "none" &&
          parseFloat(cs.outlineWidth) > 0 &&
          cs.outlineColor !== "rgba(0, 0, 0, 0)" &&
          cs.outlineColor !== "transparent";
        const shadow = cs.boxShadow && cs.boxShadow !== "none";
        const name = (
          el.getAttribute("aria-label") ||
          el.innerText ||
          el.getAttribute("placeholder") ||
          ""
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 50);
        return {
          id: el.getAttribute("data-a11y-focus-id"),
          tag: el.tagName.toLowerCase(),
          name,
          ring: Boolean(outlineVisible || shadow),
          outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
          shadow: cs.boxShadow,
        };
      });
      if (!info) {
        if (reached.size > 0) break;
        continue;
      }
      if (info.id !== null) reached.add(info.id);
      tabSequence.push(`${info.tag}${info.name ? ` "${info.name}"` : ""}`);
      if (!info.ring) {
        const key = `${info.tag}:${info.name}`;
        if (!focusNoRing.includes(key)) focusNoRing.push(key);
      }
      if (step > 10 && reached.size === dom.focusableCount) break;
    }
    if (reached.size !== dom.focusableCount) {

      push(
        "keyboard-reachability",
        `reached ${reached.size}/${dom.focusableCount} focusable elements in 200 Tabs`
      );
    }
    for (const item of focusNoRing) push("focus-not-visible", item);

    // Targeted keyboard interactions: FAQ accordion + delivery toggle + COD validation.
    const faq = page.locator("button[aria-expanded]").first();
    await faq.focus();
    const beforeExpanded = await faq.getAttribute("aria-expanded");
    await page.keyboard.press("Enter");
    const afterEnter = await faq.getAttribute("aria-expanded");
    await page.keyboard.press(" ");
    const afterSpace = await faq.getAttribute("aria-expanded");
    if (!(beforeExpanded === "true" && afterEnter === "false" && afterSpace === "true")) {
      push(
        "keyboard-accordion",
        `FAQ aria-expanded ${beforeExpanded} -> ${afterEnter} -> ${afterSpace}`
      );
    }

    const officeButton = page.getByRole("button", { name: "إلى المكتب" });
    const homeButton = page.getByRole("button", { name: "إلى المنزل" });
    await officeButton.focus();
    const beforeOffice = await officeButton.getAttribute("aria-pressed");
    const beforeHome = await homeButton.getAttribute("aria-pressed");
    await page.keyboard.press("Enter");
    const afterOffice = await officeButton.getAttribute("aria-pressed");
    const afterHome = await homeButton.getAttribute("aria-pressed");
    if (
      !(
        beforeOffice === "false" &&
        beforeHome === "true" &&
        afterOffice === "true" &&
        afterHome === "false"
      )
    ) {
      push(
        "keyboard-toggle",
        `office ${beforeOffice}->${afterOffice}, home ${beforeHome}->${afterHome}`
      );
    }
    await homeButton.focus();
    await page.keyboard.press("Space");
    const spaceOffice = await officeButton.getAttribute("aria-pressed");
    const spaceHome = await homeButton.getAttribute("aria-pressed");
    if (spaceOffice !== "false" || spaceHome !== "true") {
      push(
        "keyboard-toggle",
        `Space did not select home (office=${spaceOffice}, home=${spaceHome})`
      );
    }

    const firstVariant = page.getByRole("button", { name: "أسود · متوسط" });
    const secondVariant = page.getByRole("button", { name: "أبيض · كبير" });
    await secondVariant.focus();
    await page.keyboard.press("Enter");
    const firstPressed = await firstVariant.getAttribute("aria-pressed");
    const variantPressed = await secondVariant.getAttribute("aria-pressed");
    if (variantPressed !== "true" || firstPressed !== "false") {
      push(
        "keyboard-variant",
        `first=${firstPressed} second=${variantPressed}`
      );
    }

    const nameInput = page.getByPlaceholder("الاسم واللقب");
    await nameInput.focus();
    const submitButton = page
      .locator('#product-order-form button[type="submit"]')
      .first();
    await submitButton.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    const invalidFocus = await page.evaluate(() => {
      const el = document.activeElement as HTMLInputElement | null;
      return {
        tag: el?.tagName ?? "",
        placeholder: el?.getAttribute("placeholder") ?? "",
        invalid: el ? !el.checkValidity() : false,
        message: el && "validationMessage" in el ? el.validationMessage : "",
      };
    });
    if (
      invalidFocus.tag !== "INPUT" ||
      !invalidFocus.invalid ||
      !invalidFocus.message
    ) {
      push("cod-validation-focus", JSON.stringify(invalidFocus));
    }

    const report = {
      label: args.label,
      url,
      violations,
      domAudit: dom,
      keyboard: {
        focusableCount: dom.focusableCount,
        reachedCount: reached.size,
        focusNoRing,
        firstSteps: tabSequence.slice(0, 12),
        validationFocus: invalidFocus,
      },
    };
    const dir = path.join(ROOT, "e2e-artifacts", "a11y");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, `${args.label}.json`),
      JSON.stringify(report, null, 2),
      "utf8"
    );

    console.log(`\n=== A11y audit (${args.label}) ===`);
    console.log(`focusables=${dom.focusableCount} reached=${reached.size}`);
    if (!violations.length) console.log("PASS: 0 violations");
    for (const violation of violations) {
      console.log(`FAIL [${violation.rule}] ${violation.detail}`);
    }
    console.log(`\nheadings: ${dom.headings.join(" | ")}`);
    console.log(`first tab steps: ${report.keyboard.firstSteps.join(" -> ")}`);
    console.log(
      `store-1 before=${checksumBefore.hash.slice(0, 12)}`
    );
    if (violations.length) process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await server.stop().catch(() => {});
    if (ownerId && storeId) {
      await cleanupE2eData(conn, ownerId, [storeId]).catch(error => {
        console.error("[a11y] cleanup failed:", error);
      });
      const leftovers = await verifyCleanup(conn, ownerId, [storeId]).catch(
        error => {
          console.error("[a11y] verifyCleanup failed:", error);
          return { unknown: 1 };
        }
      );
      console.log(`[a11y] cleanup leftovers=${JSON.stringify(leftovers)}`);
    }
    const checksumAfter = await checksumStore1(conn).catch(() => null);
    if (checksumAfter) {
      console.log(`[a11y] store-1 after=${checksumAfter.hash.slice(0, 12)}`);
    }
    await conn.end().catch(() => {});
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
