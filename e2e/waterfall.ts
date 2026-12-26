/**
 * Production waterfall measurement for the product page.
 *
 * Env conditions: production build (pnpm build + node dist/index.js),
 * Slow 4G (150ms RTT, 200KB/s down, 93.75KB/s up) + CPU x4, 390x844 DPR1,
 * cold browser cache (new context + CDP cache disabled), 5 runs + median.
 *
 * Usage:
 *   pnpm exec tsx e2e/waterfall.ts --label baseline
 *   pnpm exec tsx e2e/waterfall.ts --label experiment-a --skip-build
 *
 * Creates a throwaway E2E store/product fixture in the dev DB, never touches
 * store-1 (checksum verified before/after), and cleans up in finally.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { chromium, type Browser, type BrowserContext } from "playwright";
import {
  E2E_PORT,
  ROOT,
  RUN_SHORT,
  STOREFRONT_HOST,
  databaseUrl,
} from "./config";
import {
  checksumStore1,
  cleanupE2eData,
  createOwner,
  createProductFixture,
  createStoreFixture,
  verifyCleanup,
} from "./db";
import { createHeavyPngBuffer } from "./fixtures";
import { runProductionBuild, startServer, type ServerHandle } from "./server";

type RequestRecord = {
  url: string;
  category:
    | "html"
    | "js"
    | "css"
    | "font"
    | "image"
    | "data"
    | "api"
    | "other";
  startMs: number;
  responseStartMs: number;
  responseEndMs: number;
  durationMs: number;
  transferBytes: number;
  encodedBodyBytes: number;
  hasPublicGet: boolean;
  hasPublicConfig: boolean;
};

type RunResult = {
  ttfbMs: number;
  htmlResponseEndMs: number;
  domContentLoadedMs: number;
  loadMs: number;
  fcpMs: number;
  lcpMs: number;
  lcpElement: string;
  lcpUrl: string;
  cls: number;
  requests: RequestRecord[];
  jsRequests: number;
  jsBytes: number;
  jsEndMs: number;
  cssRequests: number;
  cssBytes: number;
  fontRequests: number;
  fontBytes: number;
  fontEndMs: number;
  imageRequests: number;
  imageBytes: number;
  imageEndMs: number;
  dataRequests: number;
  dataBytes: number;
  apiRequests: number;
  apiBytes: number;
  publicGetCount: number;
  publicGetBytes: number;
  publicGetStartMs: number | null;
  publicGetEndMs: number | null;
  publicGetDurationMs: number | null;
  publicConfigCount: number;
  publicConfigBytes: number;
  publicConfigStartMs: number | null;
  publicConfigEndMs: number | null;
  publicConfigDurationMs: number | null;
  totalRequests: number;
  totalBytes: number;
  apiUrls: string[];
};

type Summary = {
  label: string;
  measuredAt: string;
  environment: {
    mode: "production";
    viewport: string;
    network: string;
    cpuThrottle: number;
    runs: number;
    cache: string;
    url: string;
    productId: number;
    storeSlug: string;
  };
  median: Record<string, number | string | null>;
  runs: RunResult[];
  firstRunWaterfall: RequestRecord[];
};

const LCP_INIT_SCRIPT = () => {
  const w = window as unknown as {
    __wfLcp?: Array<Record<string, unknown>>;
    __wfCls?: number;
  };
  w.__wfLcp = [];
  w.__wfCls = 0;
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const element = (
          entry as PerformanceEntry & { element?: Element | null }
        ).element;
        w.__wfLcp!.push({
          startTime: entry.startTime,
          url: (entry as PerformanceEntry & { url?: string }).url ?? "",
          tag: element?.tagName ?? "",
          id: element?.id ?? "",
          className:
            typeof element?.className === "string"
              ? element.className.slice(0, 100)
              : "",
        });
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    /* unsupported */
  }
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          hadRecentInput?: boolean;
          value?: number;
        };
        if (!shift.hadRecentInput) {
          w.__wfCls = (w.__wfCls ?? 0) + (shift.value ?? 0);
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* unsupported */
  }
};

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function medianNullable(values: Array<number | null>): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? median(present) : null;
}

function classify(url: string): {
  category: RequestRecord["category"];
  hasPublicGet: boolean;
  hasPublicConfig: boolean;
} {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    /* keep raw */
  }
  const hasPublicGet = decoded.includes("products.publicGet");
  const hasPublicConfig = decoded.includes("storefront.publicConfig");
  if (url.includes("/api/trpc/")) {
    return { category: "api", hasPublicGet, hasPublicConfig };
  }
  const pathname = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  if (/\.js($|\?)/.test(pathname)) return { category: "js", hasPublicGet, hasPublicConfig };
  if (/\.css($|\?)/.test(pathname)) return { category: "css", hasPublicGet, hasPublicConfig };
  if (/\.(woff2?|ttf|otf)($|\?)/.test(pathname))
    return { category: "font", hasPublicGet, hasPublicConfig };
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico)($|\?)/.test(pathname)) {
    return { category: "image", hasPublicGet, hasPublicConfig };
  }
  if (/\.json($|\?)/.test(pathname)) {
    return { category: "data", hasPublicGet, hasPublicConfig };
  }
  if (url === "" || pathname === "/") {
    return { category: "html", hasPublicGet, hasPublicConfig };
  }
  return { category: "other", hasPublicGet, hasPublicConfig };
}

async function measureRun(browser: Browser, url: string, productTitle: string) {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: "ar-DZ",
  });
  try {
    const page = await context.newPage();
    page.on("pageerror", error =>
      console.error("[wf][pageerror]", error.message)
    );
    page.on("requestfailed", request =>
      console.error(
        "[wf][requestfailed]",
        request.url(),
        request.failure()?.errorText
      )
    );
    page.on("response", response => {
      if (response.status() >= 400) {
        console.error("[wf][http]", response.status(), response.url());
      }
    });
    await page.addInitScript(LCP_INIT_SCRIPT);
    const client = await context.newCDPSession(page);
    await client.send("Network.enable");
    await client.send("Network.setCacheDisabled", { cacheDisabled: true });
    await client.send("Network.clearBrowserCache");
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 200_000,
      uploadThroughput: 93_750,
      connectionType: "cellular4g",
    });
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    const response = await page.goto(url, {
      waitUntil: "load",
      timeout: 180_000,
    });
    if (!response || response.status() !== 200) {
      throw new Error(`Unexpected status ${response?.status()} for ${url}`);
    }
    await page
      .waitForLoadState("networkidle", { timeout: 60_000 })
      .catch(() => undefined);
    await page.waitForTimeout(800);
    await page
      .getByText(productTitle, { exact: false })
      .first()
      .waitFor({ timeout: 30_000 })
      .catch(() => undefined);
    await page.waitForTimeout(3000);
    const visible = await page.getByText(productTitle, { exact: false }).count();
    if (!visible) {
      const bodyText = await page.locator("body").innerText().catch(() => "");
      const hasBoot = await page
        .locator("#sf-boot-product")
        .count()
        .catch(() => 0);
      throw new Error(
        `Product title not rendered on ${url} (boot=${hasBoot}, body=${bodyText
          .replace(/\s+/g, " ")
          .slice(0, 300)})`
      );
    }

    const raw = await page.evaluate(() => {
      const nav = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming | undefined;
      const resources = performance.getEntriesByType(
        "resource"
      ) as PerformanceResourceTiming[];
      const paints = performance.getEntriesByType("paint") as Array<
        PerformanceEntry & { name: string }
      >;
      const w = window as unknown as {
        __wfLcp?: Array<{
          startTime: number;
          tag?: string;
          id?: string;
          className?: string;
          url?: string;
        }>;
        __wfCls?: number;
      };
      const lcpEntries = w.__wfLcp ?? [];
      const lcp = lcpEntries[lcpEntries.length - 1];
      const fcp = paints.find(entry => entry.name === "first-contentful-paint");
      return {
        nav: nav
          ? {
              startTime: nav.startTime,
              requestStart: nav.requestStart,
              responseStart: nav.responseStart,
              responseEnd: nav.responseEnd,
              domContentLoadedEventEnd: nav.domContentLoadedEventEnd,
              loadEventEnd: nav.loadEventEnd,
              transferSize: nav.transferSize,
              encodedBodySize: nav.encodedBodySize,
            }
          : null,
        resources: resources.map(entry => ({
          name: entry.name,
          initiatorType: entry.initiatorType,
          startTime: entry.startTime,
          responseStart: entry.responseStart,
          responseEnd: entry.responseEnd,
          transferSize: entry.transferSize,
          encodedBodySize: entry.encodedBodySize,
        })),
        fcpMs: fcp ? Math.round(fcp.startTime) : 0,
        lcp: lcp
          ? {
              startTime: Math.round(lcp.startTime),
              element: `${lcp.tag ?? ""}${lcp.id ? `#${lcp.id}` : ""}${lcp.className ? `.${String(lcp.className).split(/\s+/).slice(0, 2).join(".")}` : ""}`,
              url: lcp.url ?? "",
            }
          : null,
        cls: Number((w.__wfCls ?? 0).toFixed(4)),
      };
    });

    const records: RequestRecord[] = [];
    if (raw.nav) {
      records.push({
        url: "document",
        category: "html",
        startMs: Math.round(raw.nav.startTime),
        responseStartMs: Math.round(raw.nav.responseStart),
        responseEndMs: Math.round(raw.nav.responseEnd),
        durationMs: Math.round(raw.nav.responseEnd - raw.nav.startTime),
        transferBytes: raw.nav.transferSize,
        encodedBodyBytes: raw.nav.encodedBodySize,
        hasPublicGet: false,
        hasPublicConfig: false,
      });
    }
    for (const resource of raw.resources) {
      const { category, hasPublicGet, hasPublicConfig } = classify(
        resource.name
      );
      records.push({
        url: resource.name,
        category,
        startMs: Math.round(resource.startTime),
        responseStartMs: Math.round(resource.responseStart),
        responseEndMs: Math.round(resource.responseEnd),
        durationMs: Math.round(resource.responseEnd - resource.startTime),
        transferBytes: resource.transferSize,
        encodedBodyBytes: resource.encodedBodySize,
        hasPublicGet,
        hasPublicConfig,
      });
    }

    const sum = (items: RequestRecord[]) =>
      items.reduce((total, item) => total + item.transferBytes, 0);
    const maxEnd = (items: RequestRecord[]) =>
      items.reduce((max, item) => Math.max(max, item.responseEndMs), 0);
    const js = records.filter(item => item.category === "js");
    const css = records.filter(item => item.category === "css");
    const fonts = records.filter(item => item.category === "font");
    const images = records.filter(item => item.category === "image");
    const dataFiles = records.filter(item => item.category === "data");
    const api = records.filter(item => item.category === "api");
    const publicGet = api.filter(item => item.hasPublicGet);
    const publicConfig = api.filter(item => item.hasPublicConfig);
    const earliest = (items: RequestRecord[]) =>
      items.length ? Math.min(...items.map(item => item.startMs)) : null;
    const latest = (items: RequestRecord[]) =>
      items.length ? Math.max(...items.map(item => item.responseEndMs)) : null;

    return {
      ttfbMs: raw.nav ? Math.round(raw.nav.responseStart) : 0,
      htmlResponseEndMs: raw.nav ? Math.round(raw.nav.responseEnd) : 0,
      domContentLoadedMs: raw.nav
        ? Math.round(raw.nav.domContentLoadedEventEnd)
        : 0,
      loadMs: raw.nav ? Math.round(raw.nav.loadEventEnd) : 0,
      fcpMs: raw.fcpMs,
      lcpMs: raw.lcp?.startTime ?? 0,
      lcpElement: raw.lcp?.element ?? "",
      lcpUrl: raw.lcp?.url ?? "",
      cls: raw.cls,
      requests: records,
      jsRequests: js.length,
      jsBytes: sum(js),
      jsEndMs: maxEnd(js),
      cssRequests: css.length,
      cssBytes: sum(css),
      fontRequests: fonts.length,
      fontBytes: sum(fonts),
      fontEndMs: maxEnd(fonts),
      imageRequests: images.length,
      imageBytes: sum(images),
      imageEndMs: maxEnd(images),
      dataRequests: dataFiles.length,
      dataBytes: sum(dataFiles),
      apiRequests: api.length,
      apiBytes: sum(api),
      publicGetCount: publicGet.length,
      publicGetBytes: sum(publicGet),
      publicGetStartMs: earliest(publicGet),
      publicGetEndMs: latest(publicGet),
      publicGetDurationMs: publicGet.length
        ? Math.round(
            Math.max(...publicGet.map(item => item.durationMs))
          )
        : null,
      publicConfigCount: publicConfig.length,
      publicConfigBytes: sum(publicConfig),
      publicConfigStartMs: earliest(publicConfig),
      publicConfigEndMs: latest(publicConfig),
      publicConfigDurationMs: publicConfig.length
        ? Math.round(
            Math.max(...publicConfig.map(item => item.durationMs))
          )
        : null,
      totalRequests: records.length,
      totalBytes: sum(records),
      apiUrls: api.map(item => item.url),
    };
  } finally {
    await context.close();
  }
}

function parseArgs(argv: string[]) {
  let label = "baseline";
  let runs = 5;
  let skipBuild = false;
  let productTitle = "Perf Waterfall Product";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--skip-build") {
      skipBuild = true;
      continue;
    }
    if (arg === "--label") {
      label = argv[index + 1] ?? label;
      index += 1;
      continue;
    }
    if (arg === "--runs") {
      runs = Math.max(1, Number(argv[index + 1]) || runs);
      index += 1;
      continue;
    }
  }
  return { label, runs, skipBuild, productTitle };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const conn = mysql.createPool({
    uri: databaseUrl(),
    waitForConnections: true,
    connectionLimit: 4,
  });
  let server: ServerHandle | undefined;
  let browser: Browser | undefined;
  let ownerId: number | undefined;
  let storeId: number | undefined;
  let storeSlug = "";
  let productId = 0;
  try {
    const checksumBefore = await checksumStore1(conn);
    console.log(
      `[wf] label=${args.label} runs=${args.runs} store-1=${checksumBefore.hash.slice(0, 12)}`
    );

    const owner = await createOwner(conn);
    ownerId = owner.id;
    const store = await createStoreFixture(
      conn,
      owner.id,
      `wf-${args.label}`,
      "Perf Waterfall Store"
    );
    storeId = store.id;
    storeSlug = store.slug;

    const heavyPng = await createHeavyPngBuffer();
    const { processAndStoreImage } = await import(
      "../server/media/imageStore"
    );
    const image = await processAndStoreImage(heavyPng, {
      prefix: `products/${owner.id}`,
      fileName: "wf-product",
    });
    productId = await createProductFixture(conn, store, {
      title: args.productTitle,
      price: "2500.00",
      inventory: 20,
      imageUrl: image.url,
      imageStorageKey: image.storageKey,
    });

    if (!args.skipBuild) {
      runProductionBuild(ROOT, { priorityHigh: false, label: `wf-${args.label}` });
    }
    server = await startServer({
      mode: "production",
      port: E2E_PORT,
      entry: path.join(ROOT, "dist", "index.js"),
      cwd: ROOT,
      label: `wf-prod-${args.label}`,
    });

    const productUrl = `${STOREFRONT_HOST(storeSlug)}/p/${productId}`;
    browser = await chromium.launch({
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP *.localtest.me 127.0.0.1, MAP localtest.me 127.0.0.1",
      ],
    });

    const runs: RunResult[] = [];
    for (let index = 0; index < args.runs; index += 1) {
      const run = await measureRun(browser, productUrl, args.productTitle);
      runs.push(run);
      console.log(
        `[wf] run ${index + 1}/${args.runs}: LCP=${run.lcpMs}ms TTFB=${run.ttfbMs}ms JS=${run.jsBytes}B fonts=${run.fontBytes}B publicGet=${run.publicGetDurationMs ?? "-"}ms publicConfig=${run.publicConfigDurationMs ?? "-"}ms data=${run.dataBytes}B img=${run.imageBytes}B req=${run.totalRequests}`
      );
    }

    const med = (key: keyof RunResult) =>
      median(runs.map(run => Number(run[key] ?? 0)));
    const medianSummary: Record<string, number | string | null> = {
      ttfbMs: med("ttfbMs"),
      htmlResponseEndMs: med("htmlResponseEndMs"),
      domContentLoadedMs: med("domContentLoadedMs"),
      loadMs: med("loadMs"),
      fcpMs: med("fcpMs"),
      lcpMs: med("lcpMs"),
      lcpElement:
        runs.map(run => run.lcpElement).find(Boolean) ?? "",
      lcpUrl: runs.map(run => run.lcpUrl).find(Boolean) ?? "",
      cls: median(runs.map(run => Math.round(run.cls * 10000))) / 10000,
      totalRequests: med("totalRequests"),
      totalBytes: med("totalBytes"),
      jsRequests: med("jsRequests"),
      jsBytes: med("jsBytes"),
      jsEndMs: med("jsEndMs"),
      cssRequests: med("cssRequests"),
      cssBytes: med("cssBytes"),
      fontRequests: med("fontRequests"),
      fontBytes: med("fontBytes"),
      fontEndMs: med("fontEndMs"),
      imageRequests: med("imageRequests"),
      imageBytes: med("imageBytes"),
      imageEndMs: med("imageEndMs"),
      dataRequests: med("dataRequests"),
      dataBytes: med("dataBytes"),
      apiRequests: med("apiRequests"),
      apiBytes: med("apiBytes"),
      publicGetCount: med("publicGetCount"),
      publicGetBytes: med("publicGetBytes"),
      publicGetStartMs: medianNullable(
        runs.map(run => run.publicGetStartMs)
      ),
      publicGetEndMs: medianNullable(runs.map(run => run.publicGetEndMs)),
      publicGetDurationMs: medianNullable(
        runs.map(run => run.publicGetDurationMs)
      ),
      publicConfigCount: med("publicConfigCount"),
      publicConfigBytes: med("publicConfigBytes"),
      publicConfigStartMs: medianNullable(
        runs.map(run => run.publicConfigStartMs)
      ),
      publicConfigEndMs: medianNullable(
        runs.map(run => run.publicConfigEndMs)
      ),
      publicConfigDurationMs: medianNullable(
        runs.map(run => run.publicConfigDurationMs)
      ),
    };

    const summary: Summary = {
      label: args.label,
      measuredAt: new Date().toISOString(),
      environment: {
        mode: "production",
        viewport: "390x844 DPR1",
        network: "Slow 4G (150ms RTT, 200KB/s down, 93.75KB/s up)",
        cpuThrottle: 4,
        runs: args.runs,
        cache: "cold browser cache per run (new context + CDP cache disabled + clearBrowserCache)",
        url: productUrl,
        productId,
        storeSlug,
      },
      median: medianSummary,
      runs,
      firstRunWaterfall: [...runs[0].requests].sort(
        (a, b) => a.startMs - b.startMs
      ),
    };

    const dir = path.join(ROOT, "e2e-artifacts", "waterfall");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${args.label}.json`);
    fs.writeFileSync(file, JSON.stringify(summary, null, 2), "utf8");

    console.log(`\n=== Waterfall summary (${args.label}) ===`);
    console.log(JSON.stringify(medianSummary, null, 2));
    console.log(`\nAPI URLs (run 1):`);
    for (const apiUrl of runs[0].apiUrls) console.log(`  ${apiUrl}`);
    console.log(`\nFirst run waterfall:`);
    for (const item of summary.firstRunWaterfall) {
      console.log(
        `  ${String(item.startMs).padStart(5)}→${String(item.responseEndMs).padEnd(5)} ${item.category.padEnd(5)} ${String(item.transferBytes).padStart(7)}B ${item.url.replace(productUrl, "<product>").slice(0, 140)}`
      );
    }
    console.log(`\nSaved ${path.relative(ROOT, file)}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await server.stop().catch(() => {});
    if (ownerId && storeId) {
      await cleanupE2eData(conn, ownerId, [storeId]).catch(error => {
        console.error("[wf] cleanup failed:", error);
      });
      const leftovers = await verifyCleanup(conn, ownerId, [storeId]).catch(
        error => {
          console.error("[wf] verifyCleanup failed:", error);
          return { leftovers: { unknown: 1 } };
        }
      );
      console.log(`[wf] cleanup leftovers=${JSON.stringify(leftovers)}`);
    }
    const checksumAfter = await checksumStore1(conn).catch(() => null);
    if (checksumAfter) {
      console.log(`[wf] store-1 after=${checksumAfter.hash.slice(0, 12)}`);
    }
    await conn.end().catch(() => {});
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
