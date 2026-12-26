import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Browser, BrowserContext, Page } from "playwright";
import type { Pool } from "mysql2/promise";
import {
  ARTIFACTS_RUN_DIR,
  E2E_BASE_URL,
  E2E_DOMAIN,
  E2E_PORT,
  OWNER_EMAIL,
  OWNER_NAME,
  OWNER_OPEN_ID,
  ROOT,
  RUN_SHORT,
  STOREFRONT_HOST,
  ensureArtifactsDir,
} from "./config";
import {
  createAgentFixture,
  createOrderFixture,
  createProductFixture,
  createStoreFixture,
  execSql,
  queryRows,
  setLatestPublishedThemeColors,
  type E2eStore,
} from "./db";
import {
  inspectStoredImage as inspectImage,
  pathForKey,
  type HeavyFixtures,
} from "./fixtures";

export type ScenarioResult = {
  name: string;
  ok: boolean;
  durationMs: number;
  details?: Record<string, unknown>;
  error?: string;
  artifacts?: { trace?: string; screenshot?: string; log?: string };
};

export type E2eContext = {
  conn: Pool;
  owner: { id: number; openId: string; name: string; email: string };
  token: string;
  ownerCookieHeader: string;
  baseUrl: string;
  browsers: Record<"chromium" | "webkit", Browser>;
  fixtures: HeavyFixtures;
  results: ScenarioResult[];
};

type PageRun = {
  context: BrowserContext;
  page: Page;
  artifactsDir: string;
  consoleErrors: string[];
  pageErrors: string[];
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function runPageScenario(
  ctx: E2eContext,
  name: string,
  browser: Browser,
  options: {
    viewport?: { width: number; height: number };
    contextOptions?: Parameters<Browser["newContext"]>[0];
    timeoutMs?: number;
  },
  fn: (run: PageRun) => Promise<Record<string, unknown> | void>
): Promise<ScenarioResult> {
  const startedAt = Date.now();
  const artifactsDir = ensureArtifactsDir("scenarios", name);
  const artifacts: ScenarioResult["artifacts"] = {};
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let context: BrowserContext | undefined;
  try {
    context = await browser.newContext({
      viewport: options.viewport ?? { width: 1440, height: 900 },
      locale: "ar-DZ",
      ...(options.contextOptions ?? {}),
    });
    await context.tracing.start({
      screenshots: true,
      snapshots: true,
      sources: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeoutMs ?? 60_000);
    page.setDefaultNavigationTimeout(90_000);
    page.on("console", message => {
      if (message.type() === "error") {
        consoleErrors.push(message.text().slice(0, 500));
      }
    });
    page.on("pageerror", error => {
      pageErrors.push(error.message.slice(0, 500));
    });
    const details = await fn({
      context,
      page,
      artifactsDir,
      consoleErrors,
      pageErrors,
    });
    await context.tracing.stop();
    const result: ScenarioResult = {
      name,
      ok: true,
      durationMs: Date.now() - startedAt,
      details: {
        ...(details ?? {}),
        ...(consoleErrors.length ? { consoleErrors } : {}),
        ...(pageErrors.length ? { pageErrors } : {}),
      },
    };
    ctx.results.push(result);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (context) {
      try {
        const tracePath = path.join(artifactsDir, "trace.zip");
        await context.tracing.stop({ path: tracePath });
        artifacts.trace = tracePath;
      } catch {
        /* ignore */
      }
      try {
        const pages = context.pages();
        const page = pages[pages.length - 1];
        if (page) {
          const screenshotPath = path.join(artifactsDir, "failure.png");
          await page.screenshot({ path: screenshotPath, fullPage: true });
          artifacts.screenshot = screenshotPath;
          const html = await page.content();
          fs.writeFileSync(path.join(artifactsDir, "page.html"), html, "utf8");
        }
      } catch {
        /* ignore */
      }
    }
    const logPath = path.join(artifactsDir, "error.txt");
    fs.writeFileSync(
      logPath,
      [
        `Scenario: ${name}`,
        `Error: ${error instanceof Error ? error.stack ?? error.message : message}`,
        `Console errors:\n${consoleErrors.join("\n")}`,
        `Page errors:\n${pageErrors.join("\n")}`,
      ].join("\n"),
      "utf8"
    );
    artifacts.log = logPath;
    const result: ScenarioResult = {
      name,
      ok: false,
      durationMs: Date.now() - startedAt,
      error: error instanceof Error ? error.stack ?? message : message,
      artifacts,
    };
    ctx.results.push(result);
    return result;
  } finally {
    if (context) {
      try {
        await context.close();
      } catch {
        /* ignore */
      }
    }
  }
}

async function addOwnerCookies(
  context: BrowserContext,
  token: string,
  storeId?: number
) {
  await context.addCookies([
    {
      name: "session",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
    ...(storeId
      ? [
          {
            name: "active_store_id",
            value: String(storeId),
            domain: "localhost",
            path: "/",
          },
        ]
      : []),
  ]);
}

function cookieHeader(token: string, storeId: number) {
  return `session=${token}; active_store_id=${storeId}`;
}

function normalizeTrpcResponse(body: any) {
  const root = Array.isArray(body) ? body[0] : body;
  const data = root?.result?.data;
  if (data && typeof data === "object" && "json" in data) return data.json;
  return data ?? root?.result ?? root;
}

function trpcErrorMessage(body: any): string {
  const root = Array.isArray(body) ? body[0] : body;
  const err = root?.error;
  return (
    err?.json?.message ??
    err?.message ??
    (typeof root?.error === "string" ? root.error : "") ??
    ""
  );
}

async function trpcCall(
  ctx: E2eContext,
  procedure: string,
  storeId: number,
  payload: unknown
) {
  const response = await fetch(`${ctx.baseUrl}/api/trpc/${procedure}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(ctx.token, storeId),
    },
    body: JSON.stringify({ json: payload }),
  });
  const text = await response.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  const root = Array.isArray(body) ? body[0] : body;
  const ok = Boolean(root && !root.error && root.result !== undefined);
  return { status: response.status, body, message: trpcErrorMessage(body), ok };
}

async function newStore(
  ctx: E2eContext,
  label: string,
  name?: string
): Promise<E2eStore> {
  return createStoreFixture(ctx.conn, ctx.owner.id, label, name);
}

async function setCart(page: Page, url: string, item: Record<string, unknown>) {
  await page.goto(`${url}/store`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.evaluate(cartItem => {
    localStorage.setItem("abdou-store:cart", JSON.stringify([cartItem]));
  }, item);
}

async function scenarioA(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "A-create-store-modern",
    ctx.browsers.chromium,
    {},
    async ({ context, page }) => {
      // Ensure the owner already has an e2e-* store so StoreSwitcher's
      // stores.active does not auto-create a default "store-*" row.
      await newStore(ctx, "a-anchor", "E2E A Anchor");
      await addOwnerCookies(context, ctx.token);
      const slug = `e2e-a-${RUN_SHORT}`;
      await page.goto(`${ctx.baseUrl}/stores/new`, {
        waitUntil: "domcontentloaded",
      });
      await page.getByRole("button", { name: /سوق شمالي/ }).click();
      await page.getByPlaceholder("اسم المتجر").fill("E2E Store A");
      await page.getByPlaceholder("storename").fill(slug);
      await page.getByText("الرابط متاح").waitFor({ timeout: 30_000 });
      await page.getByRole("button", { name: /إنشاء المتجر/ }).click();
      await page.waitForURL(/\/dashboard/, { timeout: 90_000 });

      const stores = await queryRows(
        ctx.conn,
        "SELECT id, ownerId, slug, name FROM stores WHERE slug = ?",
        [slug]
      );
      assert(stores.length === 1, `Store ${slug} was not created via UI.`);
      assert(
        Number(stores[0].ownerId) === ctx.owner.id,
        "Created store owner mismatch."
      );
      const storeId = Number(stores[0].id);
      const versions = await queryRows(
        ctx.conn,
        "SELECT versionNumber, snapshotJson FROM storefront_versions WHERE storeId = ? ORDER BY versionNumber",
        [storeId]
      );
      assert(versions.length === 1, `Expected exactly 1 published version, got ${versions.length}.`);
      assert(
        Number(versions[0].versionNumber) === 1,
        `Expected published v1, got ${versions[0].versionNumber}.`
      );
      const snapshot = JSON.parse(versions[0].snapshotJson);
      assert(
        snapshot.templateKey === "modern",
        `New store published template should be modern, got ${snapshot.templateKey}.`
      );
      const drafts = await queryRows(
        ctx.conn,
        "SELECT configJson, concurrencyVersion FROM storefront_drafts WHERE storeId = ?",
        [storeId]
      );
      assert(drafts.length === 1, "Expected one draft row for new store.");
      assert(
        JSON.parse(drafts[0].configJson).templateKey === "modern",
        "New store draft should be modern."
      );

      const storefrontUrl = STOREFRONT_HOST(slug);
      const storefront = await context.newPage();
      storefront.setDefaultTimeout(60_000);
      const response = await storefront.goto(`${storefrontUrl}/`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(response?.status() === 200, `Storefront home status ${response?.status()}.`);
      await storefront.locator("[data-sf-root]").waitFor({ timeout: 30_000 });
      const headHtml = await storefront.locator("head").innerHTML();
      assert(
        headHtml.includes('name="sf-theme-active"') &&
          headHtml.includes('id="sf-theme-tokens"') &&
          headHtml.includes("--sf-color-primary"),
        "Storefront head missing published theme v1 injection."
      );
      const themeMeta = await storefront
        .locator('meta[name="sf-theme-active"]')
        .getAttribute("data-sf-version");
      assert(themeMeta === "1", `Expected data-sf-version=1, got ${themeMeta}.`);
      const heroVisible = await storefront
        .getByText("أناقة عملية لكل يوم")
        .first()
        .isVisible()
        .catch(() => false);
      assert(heroVisible, "Modern hero title not visible on new store home.");
      return {
        storeId,
        slug,
        publishedVersion: Number(versions[0].versionNumber),
        templateKey: snapshot.templateKey,
        homeStatus: response?.status(),
        themeVersionAttr: themeMeta,
      };
    }
  );
}

async function scenarioB(
  ctx: E2eContext,
  engine: "chromium" | "webkit"
): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    `B-heavy-image-${engine}`,
    ctx.browsers[engine],
    { timeoutMs: 120_000 },
    async ({ context, page }) => {
      const store = await newStore(ctx, `b-${engine}`, `E2E B ${engine}`);
      await addOwnerCookies(context, ctx.token, store.id);
      const title = `E2E Heavy Image ${engine} ${RUN_SHORT}`;
      assert(
        ctx.fixtures.heavyPngBytes > 2_300_000 &&
          ctx.fixtures.heavyPngBytes < 2_700_000,
        `Heavy PNG fixture size is ${ctx.fixtures.heavyPngBytes}, expected ~2.4MB.`
      );
      await page.goto(`${ctx.baseUrl}/products/create`, {
        waitUntil: "domcontentloaded",
      });
      await page
        .getByPlaceholder("مثال: تيشيرت قطن أساسي")
        .fill(title);
      await page
        .getByText("السعر بعد التخفيض", { exact: true })
        .locator("xpath=..")
        .locator("input")
        .fill("2500");
      await page
        .getByText("الكمية المتاحة", { exact: true })
        .locator("xpath=..")
        .locator("input")
        .fill("50");
      await page.getByRole("button", { name: /جاهز للنشر/ }).click();
      await page
        .locator('input[type="file"][accept="image/*"]')
        .setInputFiles([
          ctx.fixtures.heavyPngPath,
          ctx.fixtures.gpsJpegPath,
        ]);
      await page.locator('img[src^="blob:"]').nth(1).waitFor({ timeout: 30_000 });

      const responsePromise = page.waitForResponse(
        response =>
          response.url().includes("/api/trpc/products.create") &&
          response.request().method() === "POST",
        { timeout: 180_000 }
      );
      await page
        .getByRole("button", { name: /حفظ المنتج/ })
        .last()
        .click();
      const response = await responsePromise;
      assert(
        response.status() === 200,
        `products.create returned HTTP ${response.status()}.`
      );
      const body = await response.json();
      const saved = normalizeTrpcResponse(body);
      assert(
        saved?.imageUpload?.images === 2,
        `Expected imageUpload.images=2, got ${JSON.stringify(saved?.imageUpload)}.`
      );
      const toast = page.getByText(/تم ضغط الصورة: من/).first();
      await toast.waitFor({ timeout: 60_000 });
      const toastText = await toast.innerText();

      const products = await queryRows(
        ctx.conn,
        "SELECT id, title, status FROM store_products WHERE storeId = ? AND title = ? ORDER BY id DESC LIMIT 1",
        [store.id, title]
      );
      assert(products.length === 1, "Saved product not found in DB.");
      const productId = Number(products[0].id);
      assert(products[0].status === "active", "Saved product is not active.");
      const images = await queryRows(
        ctx.conn,
        "SELECT id, storageKey, url FROM store_product_images WHERE productId = ? ORDER BY position, id",
        [productId]
      );
      assert(images.length === 2, `Expected 2 product images, got ${images.length}.`);
      const inspectedImages: Array<Record<string, unknown>> = [];
      for (const image of images) {
        assert(
          /-w\d+\.webp$/.test(String(image.url)),
          `Stored image URL is not a pipeline WebP master: ${image.url}`
        );
        const masterPath = pathForKey(String(image.storageKey));
        assert(fs.existsSync(masterPath), `Missing stored master file ${image.storageKey}.`);
        const masterInfo = await inspectImage(masterPath);
        assert(masterInfo.format === "webp", `Master not WebP: ${masterInfo.format}.`);
        assert(!masterInfo.hasExif, "Stored WebP still has EXIF metadata.");
        assert(
          !masterInfo.hasGpsMarker,
          "Stored WebP still contains GPS marker strings."
        );
        inspectedImages.push({
          url: image.url,
          bytes: masterInfo.bytes,
          format: masterInfo.format,
          hasExif: masterInfo.hasExif,
        });
        const base = String(image.storageKey).replace(/-w\d+\.webp$/, "");
        const dir = path.dirname(masterPath);
        const baseName = path.basename(base);
        for (const file of fs.readdirSync(dir)) {
          if (!file.startsWith(baseName)) continue;
          const info = await inspectImage(path.join(dir, file));
          assert(!info.hasExif, `Stored variant ${file} still has EXIF.`);
          assert(!info.hasGpsMarker, `Stored variant ${file} still has GPS marker.`);
        }
      }

      const storefrontUrl = STOREFRONT_HOST(store.slug);
      const productUrl = `${storefrontUrl}/p/${productId}`;
      const productResponse = await page.goto(productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(
        productResponse?.status() === 200,
        `Product page status ${productResponse?.status()}.`
      );
      const mainImage = page.locator("main img[srcset]").first();
      await mainImage.waitFor({ timeout: 90_000 });
      const imageInfo = await mainImage.evaluate(element => ({
        src: element.getAttribute("src"),
        srcset: element.getAttribute("srcset"),
        sizes: element.getAttribute("sizes"),
        loading: element.getAttribute("loading"),
      }));
      assert(
        Boolean(imageInfo.srcset) &&
          imageInfo.srcset!.split(",").length >= 2 &&
          /-w320\.webp 320w/.test(imageInfo.srcset!),
        `Main product image srcset missing/incorrect: ${JSON.stringify(imageInfo)}.`
      );
      assert(
        Boolean(imageInfo.sizes),
        "Main product image sizes attribute missing."
      );
      assert(
        /-w\d+\.webp$/.test(imageInfo.src ?? ""),
        `Main product image src is not WebP master: ${imageInfo.src}`
      );

      const direct = await trpcCall(ctx, "storefront.uploadAsset", store.id, {
        fileName: "gps-raw.jpg",
        dataUrl: `data:image/jpeg;base64,${ctx.fixtures.gpsJpegBuffer.toString("base64")}`,
      });
      assert(
        direct.status === 200,
        `Direct GPS JPEG upload failed (${direct.status}): ${direct.message}`
      );
      const directData = normalizeTrpcResponse(direct.body);
      const directKey = String(directData?.url ?? "").replace(
        /^\/manus-storage\//,
        ""
      );
      assert(directKey, "uploadAsset did not return a URL.");
      const directInfo = await inspectImage(pathForKey(directKey));
      assert(directInfo.format === "webp", "uploadAsset result is not WebP.");
      assert(!directInfo.hasExif, "uploadAsset result kept EXIF.");
      assert(!directInfo.hasGpsMarker, "uploadAsset result kept GPS markers.");

      return {
        storeId: store.id,
        productId,
        toast: toastText,
        imageUpload: saved.imageUpload,
        images: inspectedImages,
        mainImage: imageInfo,
        productUrl,
        directUpload: {
          format: directInfo.format,
          hasExif: directInfo.hasExif,
          hasGpsMarker: directInfo.hasGpsMarker,
          bytes: directInfo.bytes,
        },
      };
    }
  );
}

async function scenarioC(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "C-cod-order-ar-errors",
    ctx.browsers.chromium,
    {},
    async ({ page }) => {
      const store = await newStore(ctx, "c", "E2E C COD");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E COD Product",
        price: "3200.00",
        inventory: 15,
      });
      const productUrl = `${STOREFRONT_HOST(store.slug)}/p/${productId}`;
      const response = await page.goto(productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(response?.status() === 200, `Product page status ${response?.status()}.`);
      const form = page.locator("#product-order-form form");
      await form.waitFor({ timeout: 30_000 });
      await page.getByPlaceholder("الاسم واللقب").focus();
      const submit = form.locator('button[type="submit"]');
      await page.waitForFunction(
        () => {
          const select = document.querySelector(
            '#product-order-form select'
          ) as HTMLSelectElement | null;
          return Boolean(select && select.options.length > 1);
        },
        { timeout: 30_000 }
      );

      await form.evaluate(element => {
        (element as HTMLFormElement).noValidate = true;
      });
      const errorResponsePromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/orders.createCod"),
        { timeout: 60_000 }
      );
      await submit.click();
      const errorResponse = await errorResponsePromise;
      const errorBody = await errorResponse.json();
      assert(
        trpcErrorMessage(errorBody).length > 0,
        "Empty COD submission did not return a tRPC error."
      );
      const errorIds = [
        "#cod-name-error",
        "#cod-phone-error",
        "#cod-wilaya-error",
        "#cod-municipality-error",
      ];
      const visibleErrors: Record<string, string> = {};
      for (const selector of errorIds) {
        const locator = page.locator(selector);
        await locator.waitFor({ timeout: 20_000 });
        const text = (await locator.innerText()).trim();
        assert(
          /[\u0600-\u06FF]/.test(text),
          `Field error ${selector} is not Arabic: "${text}"`
        );
        assert(
          !/[{}\[\]]|"code"|zod/i.test(text),
          `Field error ${selector} leaked raw technical error: "${text}"`
        );
        visibleErrors[selector] = text;
      }
      assert(
        !(await page.locator("body").innerText()).includes('"code":'),
        "Raw JSON error leaked into the page."
      );

      await page
        .getByPlaceholder("الاسم واللقب")
        .fill("زبون اختبار E2E");
      await page.getByPlaceholder("05xxxxxxxx").fill("0551234567");
      const selects = form.locator("select");
      await selects.nth(0).selectOption({ index: 1 });
      await page.waitForFunction(
        () => {
          const all = Array.from(
            document.querySelectorAll("#product-order-form select")
          ) as HTMLSelectElement[];
          return Boolean(all[1] && all[1].options.length > 1);
        },
        { timeout: 30_000 }
      );
      await selects.nth(1).selectOption({ index: 1 });

      const createResponsePromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/orders.createCod"),
        { timeout: 90_000 }
      );
      await submit.click();
      const createResponse = await createResponsePromise;
      assert(
        createResponse.status() === 200,
        `COD order failed with HTTP ${createResponse.status()}.`
      );
      await page
        .getByText("تم تسجيل طلبك بنجاح")
        .first()
        .waitFor({ timeout: 30_000 });

      const orders = await queryRows(
        ctx.conn,
        "SELECT id, orderNumber, customerName, customerPhone, fulfillmentStatus, paymentMethod, total FROM store_orders WHERE storeId = ? AND customerPhone = ? ORDER BY id DESC LIMIT 1",
        [store.id, "0551234567"]
      );
      assert(orders.length === 1, "COD order not found in DB.");
      assert(
        orders[0].fulfillmentStatus === "new",
        `Expected new order status, got ${orders[0].fulfillmentStatus}.`
      );
      assert(
        orders[0].paymentMethod === "cod",
        `Expected cod payment method, got ${orders[0].paymentMethod}.`
      );
      const items = await queryRows(
        ctx.conn,
        "SELECT productId, quantity FROM store_order_items WHERE orderId = ?",
        [orders[0].id]
      );
      assert(
        items.length === 1 &&
          Number(items[0].productId) === productId &&
          Number(items[0].quantity) === 1,
        `Unexpected order items: ${JSON.stringify(items)}.`
      );
      return {
        storeId: store.id,
        productId,
        orderId: Number(orders[0].id),
        orderNumber: orders[0].orderNumber,
        errorMessages: visibleErrors,
      };
    }
  );
}

async function scenarioD(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "D-callcenter-390-pagehide",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 } },
    async ({ page }) => {
      const store = await newStore(ctx, "d", "E2E D CallCenter");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E CC Product",
        price: "1800.00",
        inventory: 10,
      });
      const orderNumber = `E2E-CC-${RUN_SHORT}`;
      const orderId = await createOrderFixture(ctx.conn, store, {
        orderNumber,
        productId,
        productTitle: "E2E CC Product",
        price: "1800.00",
      });
      const password = "E2ePass#12345";
      const email = `e2e-cc-${RUN_SHORT}@e2e.invalid`;
      await createAgentFixture(ctx.conn, store, {
        name: "E2E Agent",
        email,
        password,
      });

      await page.goto(`${ctx.baseUrl}/call-center/login`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page.getByPlaceholder("agent@example.com").fill(email);
      await page.locator('input[type="password"]').fill(password);
      const loginPromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/callCenter.login"),
        { timeout: 60_000 }
      );
      await page.getByRole("button", { name: /تسجيل الدخول/ }).click();
      const loginResponse = await loginPromise;
      assert(
        loginResponse.status() === 200,
        `Call center login failed: HTTP ${loginResponse.status()}`
      );
      await page.waitForURL(/\/call-center\/agent/, { timeout: 60_000 });
      await page
        .locator('[data-testid="cc-orders-cards"]')
        .waitFor({ timeout: 60_000 });
      const confirmButton = page.getByRole("button", {
        name: `تأكيد الطلب ${orderNumber}`,
      });
      await confirmButton.waitFor({ timeout: 30_000 });
      await confirmButton.click();
      await page.getByText("تأكيد الإجراء").waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: /نعم، تأكيد/ }).click();
      const pendingStatus = page.getByRole("status").filter({
        hasText: "سيُطبَّق «تأكيد»",
      });
      await pendingStatus.waitFor({ timeout: 20_000 });
      const pendingText = (await pendingStatus.innerText()).trim();

      const beforeStatus = await queryRows(
        ctx.conn,
        "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
        [orderId]
      );
      assert(
        beforeStatus[0]?.fulfillmentStatus === "new",
        `Order already changed before pagehide: ${beforeStatus[0]?.fulfillmentStatus}`
      );

      const navigatedAt = Date.now();
      await page.goto("about:blank");
      let statusAfter = "";
      while (Date.now() - navigatedAt < 5_000) {
        const rows = await queryRows(
          ctx.conn,
          "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
          [orderId]
        );
        statusAfter = String(rows[0]?.fulfillmentStatus ?? "");
        if (statusAfter === "confirmed") break;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      const elapsedMs = Date.now() - navigatedAt;
      assert(
        statusAfter === "confirmed",
        `Order status after pagehide is "${statusAfter}" after ${elapsedMs}ms (expected confirmed within 5s).`
      );
      const inventory = await queryRows(
        ctx.conn,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      );
      assert(
        Number(inventory[0]?.inventory) === 9,
        `Expected inventory 9 after confirmation, got ${inventory[0]?.inventory}.`
      );
      return {
        storeId: store.id,
        orderId,
        orderNumber,
        pendingText,
        statusAfter,
        flushElapsedMs: elapsedMs,
        inventory: Number(inventory[0]?.inventory),
      };
    }
  );
}

async function scenarioE(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "E-ce-color-publish",
    ctx.browsers.chromium,
    {},
    async ({ context, page }) => {
      const store = await newStore(ctx, "e", "E2E E Theme");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E Color Product",
        price: "2900.00",
        inventory: 12,
      });
      await addOwnerCookies(context, ctx.token, store.id);
      await page.goto(`${ctx.baseUrl}/store/editor`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('input[type="color"][aria-label="اللون الأساسي"]')
        .waitFor({ timeout: 60_000 });
      const colorText = page
        .locator('input[type="color"][aria-label="اللون الأساسي"]')
        .locator("xpath=..")
        .locator('input[type="text"]');
      const newColor = "#C81E1E";
      await colorText.fill(newColor);
      await page.getByText("غير محفوظ").waitFor({ timeout: 20_000 }).catch(() => {});
      const publishPromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/storefront.publish"),
        { timeout: 90_000 }
      );
      await page.getByRole("button", { name: "نشر", exact: true }).click();
      const publishResponse = await publishPromise;
      assert(
        publishResponse.status() === 200,
        `Publish failed with HTTP ${publishResponse.status()}.`
      );
      await page.getByText(/منشور: v2/).first().waitFor({ timeout: 30_000 });

      const published = await queryRows(
        ctx.conn,
        "SELECT versionNumber, snapshotJson FROM storefront_versions WHERE storeId = ? ORDER BY versionNumber DESC LIMIT 1",
        [store.id]
      );
      assert(
        Number(published[0]?.versionNumber) === 2,
        `Expected published v2, got ${published[0]?.versionNumber}.`
      );
      const snapshot = JSON.parse(published[0].snapshotJson);
      assert(
        String(snapshot?.theme?.colors?.["--sf-color-primary"] ?? "").toUpperCase() ===
          newColor,
        `Published primary color mismatch: ${JSON.stringify(snapshot?.theme)}`
      );

      const storefrontUrl = STOREFRONT_HOST(store.slug);
      const productUrl = `${storefrontUrl}/p/${productId}`;
      const productResponse = await page.goto(productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(productResponse?.status() === 200, "Product page failed.");
      await page.locator("[data-sf-root]").waitFor({ timeout: 30_000 });
      const productSubmit = page.locator(
        "#product-order-form button[type='submit']"
      );
      await productSubmit.waitFor({ timeout: 30_000 });
      const productTheme = await page.evaluate(() => {
        const root = document.querySelector("[data-sf-root]") as HTMLElement | null;
        if (!root) return null;
        const style = getComputedStyle(root);
        const submit = document.querySelector(
          "#product-order-form button[type='submit']"
        ) as HTMLElement | null;
        const price = document.querySelector("main p.text-3xl") as HTMLElement | null;
        let primaryColorElements = 0;
        let primaryBgElements = 0;
        for (const element of Array.from(document.querySelectorAll("main *"))) {
          const computed = getComputedStyle(element);
          if (computed.color === "rgb(200, 30, 30)") primaryColorElements += 1;
          if (computed.backgroundColor === "rgb(200, 30, 30)")
            primaryBgElements += 1;
        }
        return {
          varValue: style.getPropertyValue("--sf-color-primary").trim(),
          hoverValue: style.getPropertyValue("--sf-color-primary-hover").trim(),
          headStyle: document.getElementById("sf-theme-tokens")?.textContent ?? "",
          submitBg: submit ? getComputedStyle(submit).backgroundColor : "",
          priceColor: price ? getComputedStyle(price).color : "",
          primaryColorElements,
          primaryBgElements,
        };
      });
      assert(productTheme, "Missing [data-sf-root] on product page.");
      assert(
        productTheme!.varValue.toUpperCase() === newColor,
        `Product page primary var is "${productTheme!.varValue}".`
      );
      assert(
        /--sf-color-primary\s*:\s*#c81e1e/i.test(productTheme!.headStyle),
        "Server head style does not contain new primary color."
      );
      assert(
        productTheme!.submitBg === "rgb(200, 30, 30)",
        `Product page submit background is "${productTheme!.submitBg}" (priceColor="${productTheme!.priceColor}").`
      );

      const cartItem = {
        lineId: `e2e-${productId}`,
        productId,
        productKind: "physical",
        title: "E2E Color Product",
        price: "2900.00",
        maxQuantity: 12,
        quantity: 1,
      };
      await setCart(page, storefrontUrl, cartItem);
      await page.goto(`${storefrontUrl}/store/cart`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page.getByRole("button", { name: /مراجعة الطلب/ }).waitFor({ timeout: 30_000 });
      const cartTheme = await page.evaluate(() => {
        const root = document.querySelector("[data-sf-root]") as HTMLElement | null;
        const button = Array.from(document.querySelectorAll("button")).find(el =>
          el.textContent?.includes("مراجعة الطلب")
        ) as HTMLElement | null;
        return {
          varValue: root
            ? getComputedStyle(root).getPropertyValue("--sf-color-primary").trim()
            : "",
          buttonBg: button ? getComputedStyle(button).backgroundColor : "",
        };
      });
      assert(
        cartTheme.varValue.toUpperCase() === newColor,
        `Cart page primary var is "${cartTheme.varValue}".`
      );
      assert(
        cartTheme.buttonBg === "rgb(200, 30, 30)",
        `Cart primary button background is "${cartTheme.buttonBg}".`
      );

      await page.goto(`${storefrontUrl}/store/checkout`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      const checkoutButton = page
        .getByRole("button", { name: /تأكيد الطلب والدفع عند الاستلام/ })
        .first();
      await checkoutButton.waitFor({ timeout: 30_000 });
      const checkoutTheme = await page.evaluate(() => {
        const root = document.querySelector("[data-sf-root]") as HTMLElement | null;
        const button = Array.from(document.querySelectorAll("button")).find(el =>
          (el.textContent ?? "").includes("تأكيد الطلب والدفع عند الاستلام")
        ) as HTMLElement | null;
        return {
          varValue: root
            ? getComputedStyle(root).getPropertyValue("--sf-color-primary").trim()
            : "",
          buttonBg: button ? getComputedStyle(button).backgroundColor : "",
        };
      });
      assert(
        checkoutTheme.varValue.toUpperCase() === newColor,
        `Checkout page primary var is "${checkoutTheme.varValue}".`
      );
      assert(
        checkoutTheme.buttonBg === "rgb(200, 30, 30)",
        `Checkout primary button background is "${checkoutTheme.buttonBg}".`
      );

      return {
        storeId: store.id,
        productId,
        newColor,
        publishedVersion: 2,
        product: productTheme,
        cart: cartTheme,
        checkout: checkoutTheme,
      };
    }
  );
}

async function scenarioF(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "F-upload-reject-and-storage-headers",
    ctx.browsers.chromium,
    {},
    async ({ page }) => {
      const store = await newStore(ctx, "f", "E2E F Uploads");
      const html = "<!doctype html><script>alert('xss')</script>";
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>';
      const htmlDataUrl = `data:text/html;base64,${Buffer.from(html).toString("base64")}`;
      const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

      const uploadHtml = await trpcCall(ctx, "storefront.uploadAsset", store.id, {
        fileName: "evil.html",
        dataUrl: htmlDataUrl,
      });
      assert(
        !uploadHtml.ok,
        "HTML upload was unexpectedly accepted by storefront.uploadAsset."
      );
      assert(
        /[\u0600-\u06FF]/.test(uploadHtml.message),
        `HTML uploadAsset error is not Arabic: "${uploadHtml.message}"`
      );
      const uploadSvg = await trpcCall(ctx, "storefront.uploadAsset", store.id, {
        fileName: "evil.svg",
        dataUrl: svgDataUrl,
      });
      assert(
        !uploadSvg.ok,
        "SVG upload was unexpectedly accepted by storefront.uploadAsset."
      );
      assert(
        /[\u0600-\u06FF]/.test(uploadSvg.message),
        `SVG uploadAsset error is not Arabic: "${uploadSvg.message}"`
      );

      const productBase = {
        title: "E2E Rejected Upload",
        description: "",
        productKind: "physical",
        currency: "DZD",
        status: "draft",
        price: "100.00",
        compareAtPrice: "",
        costPerItem: "",
        inventory: 0,
        lowStockThreshold: 0,
        showStockThreshold: 0,
        trackInventory: false,
        continueSelling: false,
        deliveryPricingMode: "manual",
        variants: [],
        upsellPrice: null,
        upsellDiscountAmount: null,
      };
      const productHtml = await trpcCall(ctx, "products.create", store.id, {
        ...productBase,
        media: [
          {
            id: "m1",
            fileName: "evil.html",
            dataUrl: htmlDataUrl,
          },
        ],
      });
      assert(
        !productHtml.ok,
        "HTML upload was unexpectedly accepted by products.create."
      );
      const productSvg = await trpcCall(ctx, "products.create", store.id, {
        ...productBase,
        media: [
          {
            id: "m1",
            fileName: "evil.svg",
            dataUrl: svgDataUrl,
          },
        ],
      });
      assert(
        !productSvg.ok,
        "SVG upload was unexpectedly accepted by products.create."
      );
      const productCount = await queryRows(
        ctx.conn,
        "SELECT COUNT(*) AS c FROM store_products WHERE storeId = ?",
        [store.id]
      );
      assert(
        Number(productCount[0]?.c ?? 0) === 0,
        "Rejected uploads created a product row."
      );
      const storefrontDir = path.join(
        ROOT,
        "file_storage",
        "storefront",
        String(store.id)
      );
      assert(
        !fs.existsSync(storefrontDir) ||
          fs.readdirSync(storefrontDir).length === 0,
        "Rejected uploadAsset wrote files to storefront storage."
      );

      const probeDirName = `e2e-probe-${RUN_SHORT}`;
      const probeDir = path.join(ROOT, "file_storage", probeDirName);
      ensureDir(probeDir);
      const htmlKey = `${probeDirName}/payload.html`;
      const svgKey = `${probeDirName}/payload.svg`;
      fs.writeFileSync(path.join(probeDir, "payload.html"), html, "utf8");
      fs.writeFileSync(path.join(probeDir, "payload.svg"), svg, "utf8");
      const headers: Record<string, Record<string, string>> = {};
      try {
        for (const key of [htmlKey, svgKey]) {
          const response = await fetch(
            `${ctx.baseUrl}/manus-storage/${key}`
          );
          assert(response.status === 200, `${key} returned ${response.status}.`);
          const xContentTypeOptions =
            response.headers.get("x-content-type-options") ?? "";
          const contentDisposition =
            response.headers.get("content-disposition") ?? "";
          const contentType = response.headers.get("content-type") ?? "";
          const csp = response.headers.get("content-security-policy") ?? "";
          assert(
            xContentTypeOptions.toLowerCase() === "nosniff",
            `${key} missing nosniff (got "${xContentTypeOptions}").`
          );
          assert(
            contentDisposition.toLowerCase().includes("attachment"),
            `${key} not served as attachment (got "${contentDisposition}").`
          );
          headers[key] = {
            contentType,
            xContentTypeOptions,
            contentDisposition,
            csp,
          };
        }
      } finally {
        fs.rmSync(probeDir, { recursive: true, force: true });
      }
      return {
        storeId: store.id,
        uploadAsset: {
          html: { status: uploadHtml.status, message: uploadHtml.message },
          svg: { status: uploadSvg.status, message: uploadSvg.message },
        },
        productsCreate: {
          html: { status: productHtml.status, message: productHtml.message },
          svg: { status: productSvg.status, message: productSvg.message },
        },
        storageHeaders: headers,
      };
    }
  );
}

async function scenarioG(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "G-cod-no-abandoned-regression",
    ctx.browsers.chromium,
    {},
    async ({ page }) => {
      const store = await newStore(ctx, "g", "E2E G COD Regression");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E G COD Product",
        price: "2100.00",
        inventory: 10,
      });
      const phone = "0661234567";
      const saveAbandonedRequests: number[] = [];
      page.on("request", request => {
        if (request.url().includes("/api/trpc/orders.saveAbandoned")) {
          saveAbandonedRequests.push(Date.now());
        }
      });
      await page.route("**/api/trpc/orders.createCod*", async route => {
        if (route.request().method() !== "POST") return route.continue();
        const response = await route.fetch();
        await new Promise(resolve => setTimeout(resolve, 1_500));
        await route.fulfill({ response });
      });

      const productUrl = `${STOREFRONT_HOST(store.slug)}/p/${productId}`;
      const response = await page.goto(productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(
        response?.status() === 200,
        `Product page status ${response?.status()}.`
      );
      const form = page.locator("#product-order-form form");
      await form.waitFor({ timeout: 30_000 });
      await page.getByPlaceholder("الاسم واللقب").fill("زبون اختبار G");
      await page.waitForFunction(
        () => {
          const select = document.querySelector(
            "#product-order-form select"
          ) as HTMLSelectElement | null;
          return Boolean(select && select.options.length > 1);
        },
        undefined,
        { timeout: 30_000 }
      );
      await page.getByPlaceholder("05xxxxxxxx").fill(phone);
      const selects = form.locator("select");
      await selects.nth(0).selectOption({ index: 1 });
      await page.waitForFunction(
        () => {
          const all = Array.from(
            document.querySelectorAll("#product-order-form select")
          ) as HTMLSelectElement[];
          return Boolean(all[1] && all[1].options.length > 1);
        },
        undefined,
        { timeout: 30_000 }
      );
      await selects.nth(1).selectOption({ index: 1 });

      const clickAt = Date.now();
      const createResponsePromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/orders.createCod"),
        { timeout: 90_000 }
      );
      await form.locator('button[type="submit"]').click();
      const createResponse = await createResponsePromise;
      assert(
        createResponse.status() === 200,
        `COD order failed with HTTP ${createResponse.status()}.`
      );
      await page
        .getByText("تم تسجيل طلبك بنجاح")
        .first()
        .waitFor({ timeout: 30_000 });
      await page.waitForTimeout(2_000);

      const abandonedCallsAfterSubmit = saveAbandonedRequests.filter(
        timestamp => timestamp >= clickAt
      );
      assert(
        abandonedCallsAfterSubmit.length === 0,
        `saveAbandoned was called ${abandonedCallsAfterSubmit.length} time(s) after successful submit.`
      );
      const rows = await queryRows(
        ctx.conn,
        "SELECT id, fulfillmentStatus, customerPhone, orderNumber FROM store_orders WHERE storeId = ? AND customerPhone = ? ORDER BY id",
        [store.id, phone]
      );
      const abandonedRows = rows.filter(
        row => row.fulfillmentStatus === "abandoned"
      );
      const realRows = rows.filter(row => row.fulfillmentStatus === "new");
      assert(
        abandonedRows.length === 0,
        `Found ${abandonedRows.length} abandoned row(s) after successful order: ${JSON.stringify(abandonedRows)}`
      );
      assert(
        realRows.length === 1,
        `Expected exactly 1 real order row, got ${realRows.length}: ${JSON.stringify(rows)}`
      );
      return {
        storeId: store.id,
        productId,
        orderId: Number(realRows[0].id),
        orderNumber: realRows[0].orderNumber,
        abandonedRows: abandonedRows.length,
        abandonedCallsAfterSubmit: abandonedCallsAfterSubmit.length,
        rows: rows.length,
      };
    }
  );
}

async function scenarioH(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "H-theme-first-paint-regression",
    ctx.browsers.chromium,
    {},
    async ({ page }) => {
      const store = await newStore(ctx, "h", "E2E H First Paint");
      const expectedPrimary = "#C81E1E";
      await setLatestPublishedThemeColors(ctx.conn, store.id, {
        "--sf-color-primary": expectedPrimary,
        "--sf-color-primary-hover": "#A01818",
        "--sf-color-primary-foreground": "#FFFFFF",
      });
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E H First Paint Product",
        price: "1900.00",
        inventory: 8,
      });
      await page.route("**/api/trpc/**", async route => {
        const url = route.request().url();
        if (url.includes("storefront.publicConfig")) {
          await new Promise(resolve => setTimeout(resolve, 2_500));
          await route.continue().catch(() => {});
          return;
        }
        await route.continue().catch(() => {});
      });
      const firstPaintScript = `
(function(){
  var w = window;
  w.__sfFirstPaintSamples = [];
  var captured = false;
  function capture(phase) {
    var root = document.querySelector('[data-sf-root]');
    if (!root) return;
    var spinner = root.querySelector('svg.animate-spin');
    var computed = getComputedStyle(root);
    var primaryPaint = null;
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var cs = getComputedStyle(nodes[i]);
      if (cs.color === 'rgb(200, 30, 30)' || cs.backgroundColor === 'rgb(200, 30, 30)') {
        primaryPaint = {
          tag: nodes[i].tagName,
          color: cs.color,
          backgroundColor: cs.backgroundColor,
          text: (nodes[i].textContent || '').trim().slice(0, 40)
        };
        break;
      }
    }
    w.__sfFirstPaintSamples.push({
      phase: phase,
      at: Math.round(performance.now()),
      primary: computed.getPropertyValue('--sf-color-primary').trim(),
      hover: computed.getPropertyValue('--sf-color-primary-hover').trim(),
      spinnerColor: spinner ? getComputedStyle(spinner).color : null,
      primaryPaint: primaryPaint,
      inlineStyle: root.getAttribute('style') || ''
    });
  }
  function onFound(phase) {
    if (captured) return;
    captured = true;
    capture(phase);
    requestAnimationFrame(function(){ capture(phase + '-raf'); });
  }
  var observer = new MutationObserver(function() {
    if (document.querySelector('[data-sf-root]')) onFound('mutation');
  });
  observer.observe(document, {childList:true, subtree:true});
  function poll() {
    if (captured) return;
    if (document.querySelector('[data-sf-root]')) onFound('poll');
    else requestAnimationFrame(poll);
  }
  requestAnimationFrame(poll);
})();
`;
      await page.addInitScript({ content: firstPaintScript });

      const response = await page.goto(
        `${STOREFRONT_HOST(store.slug)}/p/${productId}`,
        { waitUntil: "domcontentloaded", timeout: 90_000 }
      );
      assert(
        response?.status() === 200,
        `Product page status ${response?.status()}.`
      );
      await page.waitForFunction(
        () =>
          Boolean(
            (window as unknown as {
              __sfFirstPaintSamples?: Array<Record<string, unknown>>;
            }).__sfFirstPaintSamples?.length
          ),
        undefined,
        { timeout: 30_000 }
      );
      const samples = await page.evaluate(
        () =>
          (window as unknown as {
            __sfFirstPaintSamples?: Array<Record<string, unknown>>;
          }).__sfFirstPaintSamples ?? []
      );
      const first = samples[0] as {
        phase: string;
        at: number;
        primary: string;
        hover: string;
        spinnerColor: string | null;
        primaryPaint: Record<string, unknown> | null;
        inlineStyle: string;
      };
      assert(
        first.primary.toUpperCase() === expectedPrimary,
        `First paint --sf-color-primary was "${first.primary}" (phase=${first.phase}, at=${first.at}ms); expected ${expectedPrimary}.`
      );
      assert(
        first.hover.toUpperCase() === "#A01818",
        `First paint --sf-color-primary-hover was "${first.hover}".`
      );
      assert(
        first.spinnerColor === "rgb(200, 30, 30)" ||
          Boolean(first.primaryPaint),
        `First paint showed no primary-colored element (spinner="${first.spinnerColor}", primaryPaint=${JSON.stringify(first.primaryPaint)}); expected rgb(200, 30, 30).`
      );
      assert(
        first.inlineStyle.trim() === "",
        `First paint already had inline theme style: "${first.inlineStyle}" (publicConfig should still be delayed).`
      );
      const headStyle = await page.evaluate(
        () => document.getElementById("sf-theme-tokens")?.textContent ?? ""
      );
      assert(
        /--sf-color-primary\s*:\s*#c81e1e/i.test(headStyle),
        "Server head theme tokens missing expected primary color."
      );
      assert(
        !/--sf-color-primary\s*:\s*#0(?:b5b43|f766e)/i.test(headStyle),
        "Server head theme tokens still contain a default primary color."
      );
      return {
        storeId: store.id,
        productId,
        expectedPrimary,
        firstPaint: first,
        sampleCount: samples.length,
      };
    }
  );
}

async function scenarioI(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "I-body-limits-max-uploads",
    ctx.browsers.chromium,
    {},
    async () => {
      const store = await newStore(ctx, "i", "E2E I Body Limits");

      const publicOversized = await fetch(
        `${ctx.baseUrl}/api/trpc/orders.createCod`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            json: { customerName: "x", padding: "a".repeat(1_100_000) },
          }),
        }
      );
      const publicBody = await publicOversized.json().catch(() => null);
      assert(
        publicOversized.status === 413,
        `Expected 413 for oversized public JSON, got ${publicOversized.status}.`
      );
      assert(
        Boolean((publicBody as { error?: string } | null)?.error),
        "Expected a JSON error message for the oversized public request."
      );

      const unauthUpload = await fetch(
        `${ctx.baseUrl}/api/trpc/storefront.uploadAsset`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            json: {
              fileName: "noauth.png",
              dataUrl:
                "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWM4oaGBFTEMLQkAgl1GAXRgBQ4AAAAASUVORK5CYII=",
            },
          }),
        }
      );
      assert(
        unauthUpload.status === 401,
        `Expected 401 for unauthenticated upload route, got ${unauthUpload.status}.`
      );

      const edge = 1240;
      const raw = crypto.randomBytes(edge * edge * 3);
      const maxPng = await sharp(raw, {
        raw: { width: edge, height: edge, channels: 3 },
      })
        .png({ compressionLevel: 0 })
        .toBuffer();
      const uploadPayloadBytes =
        `data:image/png;base64,${maxPng.toString("base64")}`.length;
      assert(
        maxPng.length <= 5 * 1024 * 1024,
        `Max asset fixture is ${maxPng.length} bytes (>5MB).`
      );
      assert(
        uploadPayloadBytes > 1024 * 1024,
        "Max asset payload should exceed the 1MB default cap."
      );
      const maxUpload = await trpcCall(ctx, "storefront.uploadAsset", store.id, {
        fileName: "max-asset.png",
        dataUrl: `data:image/png;base64,${maxPng.toString("base64")}`,
      });
      const maxUploadData = normalizeTrpcResponse(maxUpload.body) as {
        url?: string;
      } | null;
      assert(
        maxUpload.status === 200 && maxUpload.ok,
        `Max storefront upload failed (HTTP ${maxUpload.status}): ${maxUpload.message || JSON.stringify(maxUpload.body)}`
      );
      assert(
        Boolean(maxUploadData?.url),
        "Max storefront upload response is missing a URL."
      );

      const tinyPng =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWM4oaGBFTEMLQkAgl1GAXRgBQ4AAAAASUVORK5CYII=";
      const heavyDataUrl = `data:image/png;base64,${fs
        .readFileSync(ctx.fixtures.heavyPngPath)
        .toString("base64")}`;
      const media = Array.from({ length: 12 }, (_, index) => ({
        id: `i-media-${index}`,
        fileName: index === 0 ? "heavy.png" : `tiny-${index}.png`,
        dataUrl: index === 0 ? heavyDataUrl : tinyPng,
      }));
      const multiCreate = await trpcCall(ctx, "products.create", store.id, {
        title: "E2E I Multi Image Product",
        description: "",
        status: "active",
        price: "1500",
        compareAtPrice: "",
        costPerItem: "",
        sku: "",
        inventory: 5,
        lowStockThreshold: 1,
        showStockThreshold: 1,
        trackInventory: true,
        continueSelling: false,
        media,
        variants: [],
        upsellPrice: null,
        upsellDiscountAmount: null,
      });
      const multiData = normalizeTrpcResponse(multiCreate.body) as {
        id?: number;
        imageUpload?: { images?: number };
      } | null;
      assert(
        multiCreate.status === 200 && multiCreate.ok,
        `Multi-image product failed (HTTP ${multiCreate.status}): ${multiCreate.message || JSON.stringify(multiCreate.body)}`
      );
      assert(
        multiData?.imageUpload?.images === 12,
        `Expected 12 processed images, got ${JSON.stringify(multiData?.imageUpload)}.`
      );

      const maxDigitalBytes = 50 * 1024 * 1024;
      const maxDigitalBuffer = Buffer.alloc(maxDigitalBytes, 0x42);
      const maxDigitalDataUrl = `data:application/zip;base64,${maxDigitalBuffer.toString("base64")}`;
      const digitalCreate = await trpcCall(ctx, "products.create", store.id, {
        title: "E2E I Max Digital Product",
        description: "",
        status: "active",
        price: "2500",
        compareAtPrice: "",
        costPerItem: "",
        sku: "",
        inventory: 0,
        lowStockThreshold: 0,
        showStockThreshold: 0,
        trackInventory: false,
        continueSelling: true,
        productKind: "digital",
        media: [],
        variants: [],
        upsellPrice: null,
        upsellDiscountAmount: null,
        digitalFile: {
          fileName: "max-digital.zip",
          dataUrl: maxDigitalDataUrl,
          mimeType: "application/zip",
          size: maxDigitalBytes,
        },
      });
      const digitalData = normalizeTrpcResponse(digitalCreate.body) as {
        id?: number;
      } | null;
      assert(
        digitalCreate.status === 200 && digitalCreate.ok,
        `Max digital product failed (HTTP ${digitalCreate.status}): ${digitalCreate.message || JSON.stringify(digitalCreate.body)}`
      );
      assert(
        typeof digitalData?.id === "number" && digitalData.id > 0,
        "Max digital product response is missing an id."
      );
      const digitalRows = await queryRows<{
        digitalFileSize: number;
        digitalFileStorageKey: string;
      }>(
        ctx.conn,
        "SELECT digitalFileSize, digitalFileStorageKey FROM store_products WHERE id = ?",
        [digitalData!.id]
      );
      assert(
        Number(digitalRows[0]?.digitalFileSize) === maxDigitalBytes,
        `Stored digital file size mismatch: ${JSON.stringify(digitalRows[0])}.`
      );
      const digitalPath = pathForKey(digitalRows[0].digitalFileStorageKey);
      assert(
        fs.existsSync(digitalPath) &&
          fs.statSync(digitalPath).size === maxDigitalBytes,
        `Stored digital file is missing or has the wrong size at ${digitalPath}.`
      );

      return {
        storeId: store.id,
        publicOversizedStatus: publicOversized.status,
        unauthUploadStatus: unauthUpload.status,
        maxAssetInputBytes: maxPng.length,
        maxAssetPayloadChars: uploadPayloadBytes,
        multiImageCount: multiData?.imageUpload?.images ?? 0,
        maxDigitalBytes,
        maxDigitalProductId: digitalData?.id,
      };
    }
  );
}

async function scenarioJ(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "J-callcenter-outbox-offline-return",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 }, timeoutMs: 90_000 },
    async ({ page }) => {
      const store = await newStore(ctx, "j", "E2E J CallCenter Outbox");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E J Product",
        price: "2100.00",
        inventory: 10,
      });
      const orderNumber = `E2E-CCJ-${RUN_SHORT}`;
      const orderId = await createOrderFixture(ctx.conn, store, {
        orderNumber,
        productId,
        productTitle: "E2E J Product",
        price: "2100.00",
        customerName: "E2E J Customer",
        customerPhone: "0557000111",
      });
      const password = "E2ePass#12345";
      const email = `e2e-ccj-${RUN_SHORT}@e2e.invalid`;
      const agentId = await createAgentFixture(ctx.conn, store, {
        name: "E2E J Agent",
        email,
        password,
      });
      await queryRows(
        ctx.conn,
        "UPDATE call_center_agents SET generalOrderRate = '50.00', completedOrderRate = '70.00' WHERE id = ?",
        [agentId]
      );
      await queryRows(
        ctx.conn,
        "UPDATE store_order_items SET confirmationAgentId = ? WHERE orderId = ?",
        [agentId, orderId]
      );

      await page.goto(`${ctx.baseUrl}/call-center/login`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page.getByPlaceholder("agent@example.com").fill(email);
      await page.locator('input[type="password"]').fill(password);
      const loginPromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/callCenter.login"),
        { timeout: 60_000 }
      );
      await page.getByRole("button", { name: /تسجيل الدخول/ }).click();
      const loginResponse = await loginPromise;
      assert(
        loginResponse.status() === 200,
        `Call center login failed: HTTP ${loginResponse.status()}`
      );
      await page.waitForURL(/\/call-center\/agent/, { timeout: 60_000 });
      await page
        .locator('[data-testid="cc-orders-cards"]')
        .waitFor({ timeout: 60_000 });

      const updatePattern = "**/api/trpc/callCenter.updateOrderStatus*";
      await page.route(updatePattern, route => route.abort());

      const confirmButton = page.getByRole("button", {
        name: `تأكيد الطلب ${orderNumber}`,
      });
      await confirmButton.waitFor({ timeout: 30_000 });
      await confirmButton.click();
      await page.getByText("تأكيد الإجراء").waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: /نعم، تأكيد/ }).click();
      await page
        .getByRole("status")
        .filter({ hasText: "محفوظ على الجهاز" })
        .waitFor({ timeout: 20_000 });

      const outboxKey = `abdou_cc_outbox_v1:${agentId}`;
      const readOutbox = async () =>
        (await page.evaluate(key => {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : [];
        }, outboxKey)) as Array<{
          actionId: string;
          orderId: number;
          expectedStatus: string;
          targetStatus: string;
          expectedUpdatedAt: string;
        }>;
      const beforeReload = await readOutbox();
      assert(
        beforeReload.length === 1 &&
          beforeReload[0].orderId === orderId &&
          beforeReload[0].expectedStatus === "new" &&
          beforeReload[0].targetStatus === "confirmed",
        `Outbox entry not saved correctly before send: ${JSON.stringify(beforeReload)}`
      );
      const rawOutbox = await page.evaluate(
        key => localStorage.getItem(key) ?? "",
        outboxKey
      );
      assert(
        !rawOutbox.includes("E2E J Customer") &&
          !rawOutbox.includes("0557000111"),
        "Outbox entry must not contain customer data."
      );
      const token = await page.evaluate(
        () => localStorage.getItem("abdou_call_center_token") ?? ""
      );
      assert(token.length >= 32, "Agent token missing for outbox check.");
      assert(
        !rawOutbox.includes(token),
        "Outbox entry must not contain the session token."
      );

      const beforeStatus = await queryRows(
        ctx.conn,
        "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
        [orderId]
      );
      assert(
        beforeStatus[0]?.fulfillmentStatus === "new",
        `Order changed while offline: ${beforeStatus[0]?.fulfillmentStatus}`
      );
      const stockBefore = await queryRows(
        ctx.conn,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      );
      assert(
        Number(stockBefore[0]?.inventory) === 10,
        `Inventory changed while offline: ${stockBefore[0]?.inventory}`
      );

      await page.reload({ waitUntil: "domcontentloaded", timeout: 90_000 });
      await page
        .locator('[data-testid="cc-orders-cards"]')
        .waitFor({ timeout: 60_000 });
      const afterReload = await readOutbox();
      assert(
        afterReload.length === 1 &&
          afterReload[0].orderId === orderId,
        `Outbox entry lost after reload: ${JSON.stringify(afterReload)}`
      );

      await page.unroute(updatePattern);
      await page.evaluate(() => {
        window.dispatchEvent(new Event("online"));
      });

      let statusAfter = "";
      const startedAt = Date.now();
      while (Date.now() - startedAt < 15_000) {
        const rows = await queryRows(
          ctx.conn,
          "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
          [orderId]
        );
        statusAfter = String(rows[0]?.fulfillmentStatus ?? "");
        if (statusAfter === "confirmed") break;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert(
        statusAfter === "confirmed",
        `Order status after reconnect is "${statusAfter}" (expected confirmed).`
      );
      const inventory = await queryRows(
        ctx.conn,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      );
      assert(
        Number(inventory[0]?.inventory) === 9,
        `Expected inventory 9 after outbox confirm, got ${inventory[0]?.inventory}.`
      );
      const attribution = await queryRows(
        ctx.conn,
        "SELECT confirmationSource, confirmationAgentId, normalConfirmationCostSnapshot FROM store_order_items WHERE orderId = ?",
        [orderId]
      );
      assert(
        attribution[0]?.confirmationSource === "call_center" &&
          Number(attribution[0]?.confirmationAgentId) === agentId &&
          String(attribution[0]?.normalConfirmationCostSnapshot) === "50.00",
        `Commission snapshot mismatch: ${JSON.stringify(attribution[0])}`
      );
      await page.waitForFunction(
        key => {
          const raw = localStorage.getItem(key);
          return !raw || JSON.parse(raw).length === 0;
        },
        outboxKey,
        { timeout: 20_000 }
      );
      await page
        .locator('[data-testid="cc-outbox-result"]')
        .waitFor({ timeout: 20_000 });

      // Concurrent identical actions on a second order: one effect, one email
      // attempt (email dispatch itself is asserted in router unit tests).
      const order2Number = `E2E-CCJ2-${RUN_SHORT}`;
      const order2Id = await createOrderFixture(ctx.conn, store, {
        orderNumber: order2Number,
        productId,
        productTitle: "E2E J Product",
        price: "2100.00",
        customerName: "E2E J Customer 2",
        customerPhone: "0557000222",
      });
      await queryRows(
        ctx.conn,
        "UPDATE store_order_items SET confirmationAgentId = ? WHERE orderId = ?",
        [agentId, order2Id]
      );
      const order2Row = await queryRows(
        ctx.conn,
        "SELECT DATE_FORMAT(updatedAt, '%Y-%m-%dT%H:%i:%s.000Z') AS expectedUpdatedAt FROM store_orders WHERE id = ?",
        [order2Id]
      );
      const expectedUpdatedAt2 = String(order2Row[0].expectedUpdatedAt);
      const statuses = (await page.evaluate(
        async ({ tokenValue, id, expectedUpdatedAt }) => {
          const body = JSON.stringify({
            json: {
              token: tokenValue,
              orderId: id,
              fulfillmentStatus: "confirmed",
              expectedStatus: "new",
              expectedUpdatedAt,
              actionId: "concurrent-same-action-j",
              ageMs: 500,
            },
          });
          const options = {
            method: "POST",
            credentials: "include" as const,
            headers: { "content-type": "application/json" },
            body,
          };
          return Promise.all([
            fetch("/api/trpc/callCenter.updateOrderStatus", options).then(
              response => response.status
            ),
            fetch("/api/trpc/callCenter.updateOrderStatus", options).then(
              response => response.status
            ),
          ]);
        },
        { tokenValue: token, id: order2Id, expectedUpdatedAt: expectedUpdatedAt2 }
      )) as number[];
      assert(
        statuses.every(status => status === 200),
        `Concurrent duplicate actions should both be 200 (applied + no-op), got ${JSON.stringify(statuses)}.`
      );
      const order2State = await queryRows(
        ctx.conn,
        "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
        [order2Id]
      );
      assert(
        order2State[0]?.fulfillmentStatus === "confirmed",
        `Duplicate concurrent action did not confirm order: ${JSON.stringify(order2State[0])}`
      );
      const inventoryAfterDuplicate = await queryRows(
        ctx.conn,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      );
      assert(
        Number(inventoryAfterDuplicate[0]?.inventory) === 8,
        `Duplicate concurrent action deducted stock twice: ${inventoryAfterDuplicate[0]?.inventory}`
      );
      const attribution2 = await queryRows(
        ctx.conn,
        "SELECT confirmationSource, normalConfirmationCostSnapshot FROM store_order_items WHERE orderId = ?",
        [order2Id]
      );
      assert(
        attribution2[0]?.confirmationSource === "call_center" &&
          String(attribution2[0]?.normalConfirmationCostSnapshot) === "50.00",
        `Duplicate concurrent action commission mismatch: ${JSON.stringify(attribution2[0])}`
      );

      return {
        storeId: store.id,
        orderId,
        outboxAfterReload: afterReload.length,
        statusAfter,
        inventory: Number(inventoryAfterDuplicate[0]?.inventory),
        concurrentStatuses: statuses,
        concurrentInventory: Number(inventoryAfterDuplicate[0]?.inventory),
      };
    }
  );
}

async function scenarioK(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "K-callcenter-outbox-conflict-owner-edit",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 }, timeoutMs: 90_000 },
    async ({ page }) => {
      const store = await newStore(ctx, "k", "E2E K CallCenter Conflict");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E K Product",
        price: "1900.00",
        inventory: 10,
      });
      const orderNumber = `E2E-CCK-${RUN_SHORT}`;
      const orderId = await createOrderFixture(ctx.conn, store, {
        orderNumber,
        productId,
        productTitle: "E2E K Product",
        price: "1900.00",
        customerName: "E2E K Customer",
        customerPhone: "0557000333",
      });
      const password = "E2ePass#12345";
      const email = `e2e-cck-${RUN_SHORT}@e2e.invalid`;
      const agentId = await createAgentFixture(ctx.conn, store, {
        name: "E2E K Agent",
        email,
        password,
      });
      await queryRows(
        ctx.conn,
        "UPDATE store_order_items SET confirmationAgentId = ? WHERE orderId = ?",
        [agentId, orderId]
      );

      await page.goto(`${ctx.baseUrl}/call-center/login`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page.getByPlaceholder("agent@example.com").fill(email);
      await page.locator('input[type="password"]').fill(password);
      const loginPromise = page.waitForResponse(
        r => r.url().includes("/api/trpc/callCenter.login"),
        { timeout: 60_000 }
      );
      await page.getByRole("button", { name: /تسجيل الدخول/ }).click();
      await loginPromise;
      await page.waitForURL(/\/call-center\/agent/, { timeout: 60_000 });
      await page
        .locator('[data-testid="cc-orders-cards"]')
        .waitFor({ timeout: 60_000 });

      const updatePattern = "**/api/trpc/callCenter.updateOrderStatus*";
      await page.route(updatePattern, route => route.abort());
      const confirmButton = page.getByRole("button", {
        name: `تأكيد الطلب ${orderNumber}`,
      });
      await confirmButton.waitFor({ timeout: 30_000 });
      await confirmButton.click();
      await page.getByText("تأكيد الإجراء").waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: /نعم، تأكيد/ }).click();
      await page
        .getByRole("status")
        .filter({ hasText: "محفوظ على الجهاز" })
        .waitFor({ timeout: 20_000 });
      const outboxKey = `abdou_cc_outbox_v1:${agentId}`;
      const saved = await page.evaluate(
        key => JSON.parse(localStorage.getItem(key) ?? "[]").length,
        outboxKey
      );
      assert(saved === 1, `Expected one saved outbox entry, got ${saved}.`);

      // Owner updates the order to cancelled while the agent is offline.
      const ownerUpdate = await trpcCall(
        ctx,
        "orders.updateStatus",
        store.id,
        { orderId, fulfillmentStatus: "cancelled" }
      );
      assert(
        ownerUpdate.status === 200 && ownerUpdate.ok,
        `Owner status update failed: HTTP ${ownerUpdate.status} ${ownerUpdate.message}`
      );
      const ownerState = await queryRows(
        ctx.conn,
        "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
        [orderId]
      );
      assert(
        ownerState[0]?.fulfillmentStatus === "cancelled",
        `Owner update did not cancel order: ${JSON.stringify(ownerState[0])}`
      );

      await page.unroute(updatePattern);
      await page.evaluate(() => {
        window.dispatchEvent(new Event("online"));
      });
      await page
        .locator('[data-testid="cc-outbox-result"]')
        .waitFor({ timeout: 20_000 });
      const resultText = (
        await page.locator('[data-testid="cc-outbox-result"]').innerText()
      ).trim();
      assert(
        resultText.includes("تغيّرت حالة الطلب"),
        `Expected conflict message, got: ${resultText}`
      );
      await page.waitForFunction(
        key => {
          const raw = localStorage.getItem(key);
          return !raw || JSON.parse(raw).length === 0;
        },
        outboxKey,
        { timeout: 20_000 }
      );

      const finalState = await queryRows(
        ctx.conn,
        "SELECT fulfillmentStatus FROM store_orders WHERE id = ?",
        [orderId]
      );
      assert(
        finalState[0]?.fulfillmentStatus === "cancelled",
        `Stale outbox action overwrote owner status: ${JSON.stringify(finalState[0])}`
      );
      const inventory = await queryRows(
        ctx.conn,
        "SELECT inventory FROM store_products WHERE id = ?",
        [productId]
      );
      assert(
        Number(inventory[0]?.inventory) === 10,
        `Stale outbox action changed inventory: ${inventory[0]?.inventory}`
      );
      const attribution = await queryRows(
        ctx.conn,
        "SELECT confirmationSource, confirmationAgentId FROM store_order_items WHERE orderId = ?",
        [orderId]
      );
      assert(
        attribution[0]?.confirmationSource !== "call_center",
        `Stale outbox action created a commission snapshot: ${JSON.stringify(attribution[0])}`
      );

      return {
        storeId: store.id,
        orderId,
        conflictMessage: resultText,
        finalStatus: finalState[0]?.fulfillmentStatus,
        inventory: Number(inventory[0]?.inventory),
        confirmationSource: attribution[0]?.confirmationSource ?? null,
      };
    }
  );
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  assert(
    metrics.docScrollWidth <= metrics.innerWidth + 1 &&
      metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${label} has horizontal overflow: ${JSON.stringify(metrics)}`
  );
  return metrics;
}

async function scenarioL(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "L-dashboard-tables-390-products-proship",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 } },
    async ({ context, page }) => {
      const store = await newStore(ctx, "l-tables", "E2E L Tables");
      await addOwnerCookies(context, ctx.token, store.id);
      const longTitle =
        "حقيبة جلدية طويلة الاسم لاختبار الالتفاف على شاشة الهاتف";
      const productTitles = [longTitle, "ساعة ذكية", "سماعات لاسلكية"];
      const productIds: number[] = [];
      for (const title of productTitles) {
        productIds.push(
          await createProductFixture(ctx.conn, store, {
            title,
            price: "2500.00",
            inventory: 10,
          })
        );
      }

      const activeOrderNumber = `E2E-L-ACT-${RUN_SHORT}`;
      const activeOrderId = await createOrderFixture(ctx.conn, store, {
        orderNumber: activeOrderNumber,
        productId: productIds[0],
        productTitle: productTitles[0],
        price: "2500.00",
        quantity: 2,
        customerName: "عميل بروشيب",
        customerPhone: "0551234567",
      });
      await execSql(
        ctx.conn,
        `UPDATE store_orders
         SET carrierTracking = ?, carrierStatus = ?, carrierStatusUpdatedAt = NOW(),
             fulfillmentStatus = 'at_carrier'
         WHERE id = ? AND storeId = ?`,
        ["E2E-TRK-L1", "in_transit", activeOrderId, store.id]
      );
      const archivedOrderNumber = `E2E-L-ARC-${RUN_SHORT}`;
      const archivedOrderId = await createOrderFixture(ctx.conn, store, {
        orderNumber: archivedOrderNumber,
        productId: productIds[1],
        productTitle: productTitles[1],
        price: "2500.00",
        customerName: "عميل مؤرشف",
        customerPhone: "0661234567",
      });
      await execSql(
        ctx.conn,
        `UPDATE store_orders
         SET carrierTracking = ?, carrierStatus = ?, carrierStatusUpdatedAt = NOW(),
             fulfillmentStatus = 'returned'
         WHERE id = ? AND storeId = ?`,
        ["E2E-TRK-L2", "return_received", archivedOrderId, store.id]
      );

      const externalRequests: string[] = [];
      page.on("request", request => {
        const url = request.url();
        if (/^(data:|blob:)/.test(url)) return;
        try {
          const host = new URL(url).hostname;
          if (
            !["localhost", "127.0.0.1", "::1"].includes(host) &&
            !host.endsWith(".localtest.me")
          ) {
            externalRequests.push(url);
          }
        } catch {
          /* ignore malformed */
        }
      });

      // Products at 390px.
      await page.goto(`${ctx.baseUrl}/products`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('[data-testid="products-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="products-table"]').count()) === 0,
        "Products table must not be mounted on mobile."
      );
      assert(
        (await page.locator("table").count()) === 0,
        "Products mobile layout must not contain any table element."
      );
      assert(
        (await page.locator('[data-testid="product-card"]').count()) === 3,
        "Expected 3 product cards on mobile."
      );
      const productsOverflow = await assertNoHorizontalOverflow(
        page,
        "Products 390"
      );

      const longCard = page.locator('[data-testid="product-card"]').filter({
        hasText: longTitle,
      });
      for (const name of [
        `فتح صفحة هبوط ${longTitle}`,
        `تعديل ${longTitle}`,
        `تكرار ${longTitle}`,
        `حذف ${longTitle}`,
      ]) {
        const button = longCard.getByRole("button", { name });
        const box = await button.boundingBox();
        assert(
          box && box.width >= 44 && box.height >= 44,
          `Products mobile action "${name}" touch target too small: ${JSON.stringify(box)}`
        );
      }

      await longCard
        .getByRole("button", { name: `تعديل ${longTitle}` })
        .click();
      await page.waitForURL(new RegExp(`/products/${productIds[0]}/edit`), {
        timeout: 60_000,
      });
      await page.goBack({ waitUntil: "domcontentloaded" });
      await page
        .locator('[data-testid="products-cards"]')
        .waitFor({ timeout: 60_000 });

      await page
        .getByRole("button", { name: `تكرار ${productTitles[1]}` })
        .click();
      await page.waitForFunction(
        () =>
          document.querySelectorAll('[data-testid="product-card"]').length ===
          4,
        undefined,
        { timeout: 30_000 }
      );

      await page
        .getByRole("button", { name: `حذف ${productTitles[2]}` })
        .click();
      await page
        .getByRole("heading", { name: "حذف المنتج؟" })
        .waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: "إلغاء" }).click();
      await page
        .getByRole("heading", { name: "حذف المنتج؟" })
        .waitFor({ state: "detached", timeout: 20_000 });
      assert(
        (await page.locator('[data-testid="product-card"]').count()) === 4,
        "Cancelled deletion must keep all product cards."
      );
      const productsAfterOverflow = await assertNoHorizontalOverflow(
        page,
        "Products after actions 390"
      );

      // ProShip at 390px (no real carrier call).
      await page.goto(`${ctx.baseUrl}/for-ship`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('[data-testid="forship-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="forship-table"]').count()) === 0,
        "ProShip table must not be mounted on mobile."
      );
      assert(
        (await page.locator("table").count()) === 0,
        "ProShip mobile layout must not contain any table element."
      );
      await page
        .locator('[data-testid="forship-card"]')
        .filter({ hasText: activeOrderNumber })
        .waitFor({ timeout: 30_000 });
      await page.getByText("E2E-TRK-L1").waitFor({ timeout: 20_000 });
      const proshipOverflow = await assertNoHorizontalOverflow(
        page,
        "ProShip 390"
      );

      const statusSelect = page.getByLabel(
        `تعديل حالة الطلب ${activeOrderNumber}`
      );
      const statusBox = await statusSelect.boundingBox();
      assert(
        statusBox && statusBox.height >= 44,
        `ProShip status select touch height too small: ${JSON.stringify(statusBox)}`
      );
      const syncButton = page.getByRole("button", {
        name: "مزامنة",
        exact: true,
      });
      const syncBox = await syncButton.boundingBox();
      assert(
        syncBox && syncBox.height >= 44 && syncBox.width >= 44,
        `ProShip sync button touch target too small: ${JSON.stringify(syncBox)}`
      );

      await statusSelect.selectOption("processing");
      const statusDeadline = Date.now() + 20_000;
      let statusAfter = "";
      while (Date.now() < statusDeadline) {
        const rows = await queryRows(
          ctx.conn,
          "SELECT fulfillmentStatus FROM store_orders WHERE id = ? AND storeId = ?",
          [activeOrderId, store.id]
        );
        statusAfter = String(rows[0]?.fulfillmentStatus ?? "");
        if (statusAfter === "processing") break;
        await new Promise(resolve => setTimeout(resolve, 300));
      }
      assert(
        statusAfter === "processing",
        `ProShip manual status edit did not persist: "${statusAfter}"`
      );

      await page.getByRole("button", { name: /الأرشيف/ }).click();
      await page
        .locator('[data-testid="forship-card"]')
        .filter({ hasText: archivedOrderNumber })
        .waitFor({ timeout: 30_000 });
      const archiveOverflow = await assertNoHorizontalOverflow(
        page,
        "ProShip archive 390"
      );

      let dialogMessage = "";
      page.once("dialog", async dialog => {
        dialogMessage = dialog.message();
        await dialog.dismiss();
      });
      await page.getByRole("button", { name: "حذف", exact: true }).click();
      await page.waitForTimeout(500);
      assert(
        dialogMessage.includes(archivedOrderNumber),
        `Archive delete confirmation did not mention order: "${dialogMessage}"`
      );
      assert(
        (await page
          .locator('[data-testid="forship-card"]')
          .filter({ hasText: archivedOrderNumber })
          .count()) === 1,
        "Dismissed delete confirmation must keep the archived order."
      );

      const carrierRequests = externalRequests.filter(url =>
        /ecotrack|forship|carrier/i.test(url)
      );
      assert(
        carrierRequests.length === 0,
        `Real carrier requests were made: ${carrierRequests.join(", ")}`
      );
      assert(
        externalRequests.length === 0,
        `Unexpected external requests: ${externalRequests.join(", ")}`
      );

      return {
        storeId: store.id,
        productIds,
        activeOrderId,
        archivedOrderId,
        statusAfter,
        productsOverflow,
        productsAfterOverflow,
        proshipOverflow,
        archiveOverflow,
        syncBox,
        statusBox,
        dialogMessage: dialogMessage.slice(0, 120),
        externalRequests,
      };
    }
  );
}

async function scenarioM(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "M-dashboard-tables-390-digital-profit-analytics-variants-order",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 }, timeoutMs: 120_000 },
    async ({ context, page }) => {
      const store = await newStore(ctx, "m-tables", "E2E M Tables");
      await addOwnerCookies(context, ctx.token, store.id);
      const longTitle =
        "منتج طويل الاسم لاختبار الالتفاف على شاشة الهاتف في الجداول";
      const productId = await createProductFixture(ctx.conn, store, {
        title: longTitle,
        price: "3500.00",
        inventory: 12,
      });
      const digitalTitle = "كتاب رقمي طويل الاسم لاختبار الالتفاف";
      const digitalProductId = await createProductFixture(ctx.conn, store, {
        title: digitalTitle,
        price: "1500.00",
        inventory: 0,
      });
      await execSql(
        ctx.conn,
        "UPDATE store_products SET productKind = 'digital' WHERE id = ? AND storeId = ?",
        [digitalProductId, store.id]
      );

      const deliveredNumber = `E2E-M-DEL-${RUN_SHORT}`;
      const deliveredOrderId = await createOrderFixture(ctx.conn, store, {
        orderNumber: deliveredNumber,
        productId,
        productTitle: longTitle,
        price: "3500.00",
        quantity: 1,
        customerName: "عميل طويل الاسم للربحية والتحليلات",
        customerPhone: "0551112223",
      });
      await execSql(
        ctx.conn,
        `UPDATE store_orders
         SET fulfillmentStatus = 'delivered', paymentStatus = 'paid'
         WHERE id = ? AND storeId = ?`,
        [deliveredOrderId, store.id]
      );

      const digitalNumber = `E2E-M-DIG-${RUN_SHORT}`;
      const digitalOrderId = await createOrderFixture(ctx.conn, store, {
        orderNumber: digitalNumber,
        productId: digitalProductId,
        productTitle: digitalTitle,
        price: "1500.00",
        quantity: 1,
        customerName: "عميل رقمي طويل الاسم",
        customerPhone: "0661112223",
      });
      await execSql(
        ctx.conn,
        `UPDATE store_orders
         SET orderType = 'digital', paymentMethod = 'online', paymentStatus = 'pending',
             fulfillmentStatus = 'confirmed', customerEmail = 'buyer@e2e.invalid'
         WHERE id = ? AND storeId = ?`,
        [digitalOrderId, store.id]
      );

      const settings = await execSql(
        ctx.conn,
        `INSERT INTO shark_cod_settings
           (ownerId, storeId, enabled, descriptionBefore, descriptionAfter, buttonText)
         VALUES (?, ?, 1, 'قبل', 'بعد', 'احصل')`,
        [store.ownerId, store.id]
      );
      await execSql(
        ctx.conn,
        `INSERT INTO shark_cod_events
           (ownerId, storeId, settingsId, eventType, productId)
         VALUES (?, ?, ?, 'view', ?)`,
        [store.ownerId, store.id, settings.insertId, productId]
      );

      // Digital products at 390px.
      await page.goto(`${ctx.baseUrl}/digital-products`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('[data-testid="digital-orders-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="digital-orders-table"]').count()) ===
          0,
        "Digital orders table must not be mounted on mobile."
      );
      assert(
        (await page.locator('[data-testid="digital-order-card"]').count()) >= 1,
        "Expected at least one digital order card on mobile."
      );
      await page
        .locator('[data-testid="digital-order-card"]')
        .filter({ hasText: digitalNumber })
        .waitFor({ timeout: 30_000 });
      const digitalOverflow = await assertNoHorizontalOverflow(
        page,
        "Digital products 390"
      );
      const confirmButton = page
        .locator('[data-testid="digital-order-card"]')
        .filter({ hasText: digitalNumber })
        .getByRole("button", { name: "تأكيد الدفع وإنشاء الرابط" });
      const confirmBox = await confirmButton.boundingBox();
      assert(
        confirmBox && confirmBox.height >= 44,
        `Digital confirm button touch target too small: ${JSON.stringify(confirmBox)}`
      );

      // Profitability at 390px.
      await page.goto(`${ctx.baseUrl}/profitability`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('[data-testid="profit-by-product-cards"]')
        .waitFor({ timeout: 60_000 });
      await page
        .locator('[data-testid="profit-by-order-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="profit-by-product-table"]').count()) ===
          0 &&
          (await page.locator('[data-testid="profit-by-order-table"]').count()) ===
            0,
        "Profitability tables must not be mounted on mobile."
      );
      await page
        .locator('[data-testid="profit-by-order-card"]')
        .filter({ hasText: deliveredNumber })
        .waitFor({ timeout: 30_000 });
      const profitOverflow = await assertNoHorizontalOverflow(
        page,
        "Profitability 390"
      );

      // AI analytics is gated by the AI kill switch (off by default).
      await page.goto(`${ctx.baseUrl}/ai-analytics`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page.waitForFunction(
        () =>
          document.querySelector('[data-testid="ai-features-disabled"]') ||
          document.querySelector('[data-testid="wilaya-cards"]') ||
          document.querySelector('[data-testid="wilaya-table"]'),
        undefined,
        { timeout: 60_000 }
      );
      const aiGateVisible =
        (await page.locator('[data-testid="ai-features-disabled"]').count()) >
        0;
      if (aiGateVisible) {
        assert(
          (await page
            .getByText("ميزات الذكاء الاصطناعي معطلة حاليًا")
            .count()) > 0,
          "AI analytics disabled state must explain that AI is off."
        );
        assert(
          (await page.locator('[data-testid="wilaya-table"]').count()) === 0 &&
            (await page.locator('[data-testid="wilaya-cards"]').count()) === 0,
          "AI analytics content must not render while AI is disabled."
        );
      } else {
        await page
          .locator('[data-testid="wilaya-cards"]')
          .waitFor({ timeout: 60_000 });
        assert(
          (await page.locator('[data-testid="wilaya-table"]').count()) === 0,
          "AI analytics wilaya table must not be mounted on mobile."
        );
        assert(
          (await page.locator('[data-testid="wilaya-card"]').count()) >= 1,
          "Expected at least one wilaya card on mobile."
        );
      }
      const analyticsOverflow = await assertNoHorizontalOverflow(
        page,
        "AI analytics 390"
      );

      // New product variants at 390px.
      await page.goto(`${ctx.baseUrl}/products/create`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .getByRole("switch", { name: "تفعيل المتغيرات" })
        .click();
      await page
        .locator('[data-testid="variants-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="variants-table"]').count()) === 0,
        "Variants table must not be mounted on mobile."
      );
      assert(
        (await page.locator("table").count()) === 0,
        "Product create mobile layout must not contain any table element."
      );
      assert(
        (await page.locator('[data-testid="variant-card"]').count()) === 6,
        "Expected 6 variant cards on mobile."
      );
      const variantInput = page
        .locator('[data-testid="variant-card"]')
        .first()
        .locator("input")
        .first();
      const variantInputBox = await variantInput.boundingBox();
      assert(
        variantInputBox && variantInputBox.height >= 44,
        `Variant input touch height too small: ${JSON.stringify(variantInputBox)}`
      );
      const variantsOverflow = await assertNoHorizontalOverflow(
        page,
        "ProductCreate variants 390"
      );

      // Order edit at 390px.
      await page.goto(`${ctx.baseUrl}/orders/${deliveredOrderId}/edit`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .locator('[data-testid="order-items-cards"]')
        .waitFor({ timeout: 60_000 });
      assert(
        (await page.locator('[data-testid="order-items-table"]').count()) === 0,
        "Order edit items table must not be mounted on mobile."
      );
      assert(
        (await page.locator('[data-testid="order-item-card"]').count()) >= 1,
        "Expected at least one order item card on mobile."
      );
      const orderEditOverflow = await assertNoHorizontalOverflow(
        page,
        "Order edit 390"
      );

      return {
        storeId: store.id,
        productId,
        digitalProductId,
        deliveredOrderId,
        digitalOrderId,
        digitalOverflow,
        profitOverflow,
        analyticsOverflow,
        variantsOverflow,
        orderEditOverflow,
        confirmBox,
        variantInputBox,
      };
    }
  );
}

async function scenarioN(ctx: E2eContext): Promise<ScenarioResult> {
  return runPageScenario(
    ctx,
    "N-legal-pages-store-info",
    ctx.browsers.chromium,
    { viewport: { width: 390, height: 844 }, timeoutMs: 90_000 },
    async ({ page }) => {
      const store = await newStore(ctx, "n", "E2E N Legal Store");
      const productId = await createProductFixture(ctx.conn, store, {
        title: "E2E N Legal Product",
        price: "1800.00",
        inventory: 5,
      });
      const customPrivacy = "سياسة خصوصية مخصصة لمتجر E2E N.";
      const contact = {
        phone: "0550123456",
        email: "legal@e2e.invalid",
        address: "الجزائر العاصمة",
        rc: "RC-N-123",
        nif: "NIF-N-456",
      };
      await queryRows(
        ctx.conn,
        "UPDATE stores SET aiStyleConfig = ? WHERE id = ?",
        [
          JSON.stringify({
            primaryColor: "#0F766E",
            storePublicSettings: {
              contact,
              legal: {
                privacy: customPrivacy,
                terms: "",
                returns: "",
              },
            },
          }),
          store.id,
        ]
      );

      const host = STOREFRONT_HOST(store.slug);
      const home = await page.goto(`${host}/store`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(home?.status() === 200, `Store home status ${home?.status()}.`);
      await page.locator("footer").first().waitFor({ timeout: 60_000 });
      for (const path of ["/store/privacy", "/store/terms", "/store/returns"]) {
        assert(
          (await page.locator(`footer a[href="${path}"]`).count()) > 0,
          `Footer is missing legal link ${path}.`
        );
      }
      assert(
        (await page.getByText("RC-N-123").count()) > 0,
        "Footer did not show the filled RC field."
      );
      assert(
        (await page.getByText("NIF-N-456").count()) > 0,
        "Footer did not show the filled NIF field."
      );

      const privacy = await page.goto(`${host}/store/privacy`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(
        privacy?.status() === 200,
        `Privacy page status ${privacy?.status()}.`
      );
      await page
        .getByRole("heading", { level: 1, name: "سياسة الخصوصية" })
        .waitFor({ timeout: 30_000 });
      await page.getByText(customPrivacy).waitFor({ timeout: 30_000 });
      assert(
        (await page.getByText(contact.phone).count()) > 0 &&
          (await page.getByText(contact.email).count()) > 0 &&
          (await page.getByText(contact.rc).count()) > 0 &&
          (await page.getByText(contact.nif).count()) > 0,
        "Legal page did not show the filled contact/RC/NIF fields."
      );
      const canonical = await page
        .locator('link[rel="canonical"]')
        .getAttribute("href");
      assert(
        Boolean(canonical && canonical.endsWith("/store/privacy")),
        `Legal page canonical was "${canonical}".`
      );

      const product = await page.goto(`${host}/p/${productId}`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      assert(
        product?.status() === 200,
        `Product page status ${product?.status()}.`
      );
      await page
        .getByText("E2E N Legal Product", { exact: false })
        .first()
        .waitFor({ timeout: 60_000 });
      for (const path of ["/store/privacy", "/store/terms", "/store/returns"]) {
        assert(
          (await page.locator(`#product-order-form a[href="${path}"]`).count()) >
            0,
          `COD form is missing legal link ${path}.`
        );
      }
      assert(
        (await page.getByText("RC-N-123").count()) > 0,
        "Product footer did not show the filled RC field."
      );

      await queryRows(
        ctx.conn,
        "UPDATE stores SET aiStyleConfig = ? WHERE id = ?",
        [
          JSON.stringify({
            storePublicSettings: {
              contact: { phone: "", email: "", address: "", rc: "", nif: "" },
              legal: { privacy: "", terms: "", returns: "" },
            },
          }),
          store.id,
        ]
      );
      await page.goto(`${host}/store/returns`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      await page
        .getByRole("heading", { level: 1, name: "سياسة الإرجاع" })
        .waitFor({ timeout: 30_000 });
      assert(
        (await page.getByText(/تحترم إدارة|7 أيام|الإرجاع/).count()) > 0,
        "Default returns text did not render."
      );
      assert(
        (await page.getByText("RC-N-123").count()) === 0 &&
          (await page.getByText("الهاتف:").count()) === 0 &&
          (await page.getByRole("heading", { name: "معلومات الاتصال" }).count()) ===
            0,
        "Empty optional contact/RC/NIF fields must stay hidden."
      );

      return {
        storeId: store.id,
        productId,
        footerLinks: 3,
        legalPage: "/store/privacy",
        canonical,
      };
    }
  );
}

export async function runAllScenarios(ctx: E2eContext) {
  const only = (process.env.E2E_ONLY ?? "")
    .split(",")
    .map(part => part.trim().toLowerCase())
    .filter(Boolean);
  const enabled = (name: string) =>
    !only.length || only.some(part => name.toLowerCase().includes(part));
  const tasks: Array<[string, () => Promise<ScenarioResult>]> = [
    ["A-create-store-modern", () => scenarioA(ctx)],
    ["B-heavy-image-chromium", () => scenarioB(ctx, "chromium")],
    ["B-heavy-image-webkit", () => scenarioB(ctx, "webkit")],
    ["C-cod-order-ar-errors", () => scenarioC(ctx)],
    ["D-callcenter-390-pagehide", () => scenarioD(ctx)],
    ["E-ce-color-publish", () => scenarioE(ctx)],
    ["F-upload-reject-and-storage-headers", () => scenarioF(ctx)],
    ["G-cod-no-abandoned-regression", () => scenarioG(ctx)],
    ["H-theme-first-paint-regression", () => scenarioH(ctx)],
    ["I-body-limits-max-uploads", () => scenarioI(ctx)],
    ["J-callcenter-outbox-offline-return", () => scenarioJ(ctx)],
    ["K-callcenter-outbox-conflict-owner-edit", () => scenarioK(ctx)],
    ["L-dashboard-tables-390-products-proship", () => scenarioL(ctx)],
    [
      "M-dashboard-tables-390-digital-profit-analytics-variants-order",
      () => scenarioM(ctx),
    ],
    ["N-legal-pages-store-info", () => scenarioN(ctx)],
  ];
  for (const [name, run] of tasks) {
    if (enabled(name)) await run();
  }
  return ctx.results;
}
