import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext } from "playwright";
import type { Pool } from "mysql2/promise";
import {
  E2E_BASE_URL,
  E2E_PORT,
  ROOT,
  RUN_SHORT,
  STOREFRONT_HOST,
  ensureArtifactsDir,
} from "./config";
import {
  attachProductToCategory,
  createCategoryFixture,
  createOfferFixture,
  createProductFixture,
  createStoreFixture,
  execSql,
} from "./db";
import { createHeavyPngBuffer } from "./fixtures";
import {
  createHeadHighWorktree,
  createPre73Worktree,
  removeWorktree,
  runProductionBuild,
  startServer,
  type ServerHandle,
} from "./server";

type PerfRun = {
  lcpMs: number;
  lcpElement: string;
  lcpUrl: string;
  imageBytes: number;
  imageCount: number;
  images: Array<{ url: string; bytes: number }>;
  cls: number;
  fetchPriority: string | null;
};

type PerfSummary = {
  environment: {
    mode: "development" | "production";
    viewport: string;
    network: string;
    cpuThrottle: number;
    runsPerCondition: number;
    note: string;
  };
  beforeAfter: Record<
    string,
    {
      before: { runs: PerfRun[]; medianLcpMs: number; medianImageBytes: number };
      after: { runs: PerfRun[]; medianLcpMs: number; medianImageBytes: number };
    }
  >;
  fetchPriorityAb: {
    off: { runs: PerfRun[]; medianLcpMs: number };
    high: { runs: PerfRun[]; medianLcpMs: number };
    highHasFetchPriority: boolean;
    offHasFetchPriority: boolean;
    improved: boolean;
    decision: string;
  };
};

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

const LCP_INIT_SCRIPT = () => {
  const w = window as unknown as {
    __e2eLcp?: Array<Record<string, unknown>>;
    __e2eCls?: number;
  };
  w.__e2eLcp = [];
  w.__e2eCls = 0;
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const element = (
          entry as PerformanceEntry & {
            element?: Element | null;
            url?: string;
            size?: number;
          }
        ).element;
        w.__e2eLcp!.push({
          startTime: entry.startTime,
          size: (entry as PerformanceEntry & { size?: number }).size ?? 0,
          url: (entry as PerformanceEntry & { url?: string }).url ?? "",
          tag: element?.tagName ?? "",
          className:
            typeof element?.className === "string"
              ? element.className.slice(0, 120)
              : "",
          id: element?.id ?? "",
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
        if (!shift.hadRecentInput)
          w.__e2eCls = (w.__e2eCls ?? 0) + (shift.value ?? 0);
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* unsupported */
  }
};

async function gotoWithRetry(page: import("playwright").Page, url: string, timeout: number) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await page.goto(url, { waitUntil: "load", timeout });
    } catch (error) {
      lastError = error;
      const message = String(error instanceof Error ? error.message : error);
      if (
        !/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION|Timeout/i.test(
          message
        ) ||
        attempt === 2
      )
        throw error;
      await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function warmUrl(browser: Browser, url: string) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: "ar-DZ",
  });
  try {
    const page = await context.newPage();
    await gotoWithRetry(page, url, 120_000);
    await page.waitForTimeout(1500);
  } finally {
    await context.close();
  }
}

async function measureUrl(browser: Browser, url: string): Promise<PerfRun> {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: "ar-DZ",
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(LCP_INIT_SCRIPT);
    const client = await context.newCDPSession(page);
    await client.send("Network.enable");
    await client.send("Network.setCacheDisabled", { cacheDisabled: true });
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 200_000,
      uploadThroughput: 93_750,
      connectionType: "cellular4g",
    });
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    const imageRequests = new Map<
      string,
      { url: string; bytes: number; type: string; mimeType: string }
    >();
    const finishedImages = new Set<string>();
    client.on("Network.responseReceived", params => {
      const mime = params.response.mimeType ?? "";
      const requestUrl = params.response.url ?? "";
      if (
        requestUrl.includes("/manus-storage/") &&
        (params.type === "Image" || mime.startsWith("image/"))
      ) {
        imageRequests.set(params.requestId, {
          url: requestUrl,
          bytes: 0,
          type: params.type,
          mimeType: mime,
        });
      }
    });
    client.on("Network.loadingFinished", params => {
      const entry = imageRequests.get(params.requestId);
      if (entry) {
        entry.bytes = params.encodedDataLength;
        finishedImages.add(params.requestId);
      }
    });
    client.on("Network.loadingFailed", params => {
      if (imageRequests.has(params.requestId)) {
        finishedImages.add(params.requestId);
      }
    });

    await gotoWithRetry(page, url, 180_000);
    const imageDeadline = Date.now() + 120_000;
    while (Date.now() < imageDeadline) {
      const ids = Array.from(imageRequests.keys());
      const pending = ids.filter(id => !finishedImages.has(id));
      if (ids.length > 0 && pending.length === 0) break;
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(1_200);

    const metrics = await page.evaluate(() => {
      const w = window as unknown as {
        __e2eLcp?: Array<{
          startTime: number;
          tag?: string;
          id?: string;
          className?: string;
          url?: string;
        }>;
        __e2eCls?: number;
      };
      const entries = w.__e2eLcp ?? [];
      const last = entries[entries.length - 1];
      const mainImage =
        (document.querySelector("main img") as HTMLImageElement | null) ??
        (document.querySelector(
          "img[src*='/manus-storage/']"
        ) as HTMLImageElement | null);
      return {
        lcpMs: last ? Math.round(last.startTime) : 0,
        lcpElement: last
          ? `${last.tag ?? ""}${last.id ? `#${last.id}` : ""}${last.className ? `.${String(last.className).split(/\s+/).slice(0, 2).join(".")}` : ""}`
          : "",
        lcpUrl: last?.url ?? "",
        cls: Number((w.__e2eCls ?? 0).toFixed(4)),
        fetchPriority: mainImage?.getAttribute("fetchpriority") ?? null,
      };
    });
    const images = Array.from(imageRequests.values())
      .filter(item => item.bytes > 0)
      .map(item => ({ url: item.url, bytes: item.bytes }));
    return {
      lcpMs: metrics.lcpMs,
      lcpElement: metrics.lcpElement,
      lcpUrl: metrics.lcpUrl,
      imageBytes: images.reduce((sum, item) => sum + item.bytes, 0),
      imageCount: images.length,
      images,
      cls: metrics.cls,
      fetchPriority: metrics.fetchPriority,
    };
  } finally {
    await context.close();
  }
}

async function measureWithRetry(browser: Browser, url: string, label: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await measureUrl(browser, url);
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      console.log(
        `[perf] retry ${label} attempt ${attempt + 1}: ${message.slice(0, 140)}`
      );
      if (attempt < 2)
        await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function runPerformance(options: {
  conn: Pool;
  ownerId: number;
  mainServer?: ServerHandle;
  baseUrl?: string;
  mode?: "dev" | "production";
}): Promise<PerfSummary> {
  const { conn, ownerId } = options;
  const mode = options.mode ?? "dev";
  const artifactDir = ensureArtifactsDir("perf");
  const heavyPng = await createHeavyPngBuffer();
  const prepared = await import("../server/media/imageStore");
  const afterImage = await prepared.processAndStoreImage(heavyPng, {
    prefix: `products/${ownerId}`,
    fileName: "perf-heavy",
  });

  const pre73Worktree = createPre73Worktree(RUN_SHORT);
  let highWorktree: string | undefined;
  let browser: Browser | undefined;
  let prodHeadServer: ServerHandle | undefined;
  let beforeServer: ServerHandle | undefined;
  let highServer: ServerHandle | undefined;
  try {
    const beforeFileName = `perf-before-${RUN_SHORT}.png`;
    const beforeStorageKey = `products/${ownerId}/${beforeFileName}`;
    const beforeUrl = `/manus-storage/${beforeStorageKey}`;
    const beforeFilePath = path.join(pre73Worktree, "file_storage", beforeStorageKey);
    fs.mkdirSync(path.dirname(beforeFilePath), { recursive: true });
    fs.writeFileSync(beforeFilePath, heavyPng);

    const beforeStore = await createStoreFixture(
      conn,
      ownerId,
      "perf-before",
      "E2E Perf Before"
    );
    const afterStore = await createStoreFixture(
      conn,
      ownerId,
      "perf-after",
      "E2E Perf After"
    );
    const beforeProductId = await createProductFixture(conn, beforeStore, {
      title: "Perf Before Product",
      price: "2500.00",
      inventory: 20,
      imageUrl: beforeUrl,
      imageStorageKey: beforeStorageKey,
    });
    const beforeProduct2Id = await createProductFixture(conn, beforeStore, {
      title: "Perf Before Product 2",
      price: "1500.00",
      inventory: 20,
      imageUrl: beforeUrl,
      imageStorageKey: beforeStorageKey,
    });
    const beforeCategoryId = await createCategoryFixture(conn, beforeStore, {
      name: "Perf Before Category",
      slug: "perf-cat",
      imageUrl: beforeUrl,
    });
    await attachProductToCategory(
      conn,
      beforeStore,
      beforeProductId,
      beforeCategoryId
    );
    const beforeOfferId = await createOfferFixture(conn, beforeStore, {
      name: "Perf Before Bundle",
      slug: "perf-bundle",
      imageUrl: beforeUrl,
      productId: beforeProductId,
    });
    await execSql(
      conn,
      "INSERT INTO offer_products (storeId, offerId, productId, quantity) VALUES (?, ?, ?, 1)",
      [beforeStore.id, beforeOfferId, beforeProduct2Id]
    );

    const afterProductId = await createProductFixture(conn, afterStore, {
      title: "Perf After Product",
      price: "2500.00",
      inventory: 20,
      imageUrl: afterImage.url,
      imageStorageKey: afterImage.storageKey,
    });
    const afterProduct2Id = await createProductFixture(conn, afterStore, {
      title: "Perf After Product 2",
      price: "1500.00",
      inventory: 20,
      imageUrl: afterImage.url,
      imageStorageKey: afterImage.storageKey,
    });
    const afterCategoryId = await createCategoryFixture(conn, afterStore, {
      name: "Perf After Category",
      slug: "perf-cat",
      imageUrl: afterImage.url,
    });
    await attachProductToCategory(
      conn,
      afterStore,
      afterProductId,
      afterCategoryId
    );
    const afterOfferId = await createOfferFixture(conn, afterStore, {
      name: "Perf After Bundle",
      slug: "perf-bundle",
      imageUrl: afterImage.url,
      productId: afterProductId,
    });
    await execSql(
      conn,
      "INSERT INTO offer_products (storeId, offerId, productId, quantity) VALUES (?, ?, ?, 1)",
      [afterStore.id, afterOfferId, afterProduct2Id]
    );

    const pages = [
      {
        key: "product",
        before: `${STOREFRONT_HOST(beforeStore.slug)}/p/${beforeProductId}`,
        after: `${STOREFRONT_HOST(afterStore.slug)}/p/${afterProductId}`,
      },
      {
        key: "bundle",
        before: `${STOREFRONT_HOST(beforeStore.slug)}/b/perf-bundle`,
        after: `${STOREFRONT_HOST(afterStore.slug)}/b/perf-bundle`,
      },
      {
        key: "category",
        before: `${STOREFRONT_HOST(beforeStore.slug)}/store/category/perf-cat`,
        after: `${STOREFRONT_HOST(afterStore.slug)}/store/category/perf-cat`,
      },
    ];

    browser = await chromium.launch({
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP *.localtest.me 127.0.0.1, MAP localtest.me 127.0.0.1",
      ],
    });
    const summary: PerfSummary = {
      environment: {
        mode: mode === "production" ? "production" : "development",
        viewport: "390x844 DPR1",
        network: "Slow 4G (150ms RTT, 200KB/s down, 93.75KB/s up)",
        cpuThrottle: 4,
        runsPerCondition: 3,
        note: `Chromium CDP Network.emulateNetworkConditions + Emulation.setCPUThrottlingRate; ${mode === "production" ? "production build (pnpm build + node dist/index.js)" : "dev server (tsx + Vite)"}; LCP via PerformanceObserver; image bytes via CDP Network.loadingFinished; before/after = 1 run/page, fetchPriority A/B = 3 runs/condition.`,
      },
      beforeAfter: {},
      fetchPriorityAb: {
        off: { runs: [], medianLcpMs: 0 },
        high: { runs: [], medianLcpMs: 0 },
        highHasFetchPriority: false,
        offHasFetchPriority: false,
        improved: false,
        decision: "not-measured",
      },
    };

    if (mode === "production") {
      runProductionBuild(ROOT, { priorityHigh: false, label: "head-low" });
      prodHeadServer = await startServer({
        mode: "production",
        port: E2E_PORT,
        entry: path.join(ROOT, "dist", "index.js"),
        cwd: ROOT,
        label: "prod-head-low",
      });
    }

    for (const item of pages) await warmUrl(browser, item.after);
    for (const item of pages) {
      const runs: PerfRun[] = [
        await measureWithRetry(browser, item.after, "after-" + item.key),
      ];
      summary.beforeAfter[item.key] = {
        before: { runs: [], medianLcpMs: 0, medianImageBytes: 0 },
        after: {
          runs,
          medianLcpMs: median(runs.map(run => run.lcpMs)),
          medianImageBytes: median(runs.map(run => run.imageBytes)),
        },
      };
      console.log(
        `[perf] ${mode} after ${item.key}: LCP=${runs[0].lcpMs}ms img=${runs[0].imageBytes}B`
      );
    }

    const pre73Port = E2E_PORT + 1;
    if (mode === "production") {
      runProductionBuild(pre73Worktree, {
        priorityHigh: false,
        label: "pre73",
      });
      beforeServer = await startServer({
        mode: "production",
        port: pre73Port,
        entry: path.join(pre73Worktree, "dist", "index.js"),
        cwd: pre73Worktree,
        label: "prod-pre73",
      });
    } else {
      beforeServer = await startServer({
        port: pre73Port,
        cwd: pre73Worktree,
        entry: path.join(pre73Worktree, "server", "_core", "index.ts"),
        label: "pre73",
      });
    }
    for (const item of pages) {
      const url = item.before.replace(`:${E2E_PORT}`, `:${pre73Port}`);
      await warmUrl(browser, url);
      const runs: PerfRun[] = [
        await measureWithRetry(browser, url, "before-" + item.key),
      ];
      summary.beforeAfter[item.key].before = {
        runs,
        medianLcpMs: median(runs.map(run => run.lcpMs)),
        medianImageBytes: median(runs.map(run => run.imageBytes)),
      };
      console.log(
        `[perf] ${mode} before ${item.key}: LCP=${runs[0].lcpMs}ms img=${runs[0].imageBytes}B`
      );
    }
    await beforeServer.stop();
    beforeServer = undefined;

    const highPort = E2E_PORT + 2;
    if (mode === "production") {
      highWorktree = createHeadHighWorktree(RUN_SHORT);
      runProductionBuild(highWorktree, {
        priorityHigh: true,
        label: "head-high",
      });
      highServer = await startServer({
        mode: "production",
        port: highPort,
        entry: path.join(highWorktree, "dist", "index.js"),
        cwd: ROOT,
        label: "prod-head-high",
      });
    } else {
      highServer = await startServer({
        port: highPort,
        entry: path.join(ROOT, "server", "_core", "index.ts"),
        label: "head-high",
        env: { VITE_LCP_FETCH_PRIORITY_HIGH: "1" },
      });
    }
    const afterProductUrl = pages[0].after;
    const highProductUrl = afterProductUrl.replace(
      `:${E2E_PORT}`,
      `:${highPort}`
    );
    await warmUrl(browser, afterProductUrl);
    await warmUrl(browser, highProductUrl);
    const offRuns: PerfRun[] = [];
    const highRuns: PerfRun[] = [];
    for (let i = 0; i < 3; i += 1) {
      offRuns.push(await measureWithRetry(browser, afterProductUrl, "ab-off"));
      highRuns.push(await measureWithRetry(browser, highProductUrl, "ab-high"));
    }
    const offMedian = median(offRuns.map(run => run.lcpMs));
    const highMedian = median(highRuns.map(run => run.lcpMs));
    const highHasFetchPriority = highRuns.some(
      run => run.fetchPriority === "high"
    );
    const offHasFetchPriority = offRuns.some(
      run => run.fetchPriority === "high"
    );
    const improvementPercent = offMedian
      ? Number((((offMedian - highMedian) / offMedian) * 100).toFixed(2))
      : 0;
    // Require a meaningful improvement (>= 3%) so 3-run median noise cannot
    // flip the flag; a 0.2% delta is not a real LCP win.
    const improved =
      highHasFetchPriority &&
      !offHasFetchPriority &&
      improvementPercent >= 3;
    summary.fetchPriorityAb = {
      off: { runs: offRuns, medianLcpMs: offMedian },
      high: { runs: highRuns, medianLcpMs: highMedian },
      highHasFetchPriority,
      offHasFetchPriority,
      improved,
      decision: improved
        ? `KEEP fetchPriority=high (LCP ${offMedian}ms -> ${highMedian}ms, ${improvementPercent}%)`
        : `KEEP DISABLED (off ${offMedian}ms vs high ${highMedian}ms, ${improvementPercent}% change; highAttr=${highHasFetchPriority})`,
    };
    await highServer.stop();
    highServer = undefined;
    if (prodHeadServer) {
      await prodHeadServer.stop();
      prodHeadServer = undefined;
    }

    fs.writeFileSync(
      path.join(
        artifactDir,
        mode === "production"
          ? "perf-results-production.json"
          : "perf-results.json"
      ),
      JSON.stringify(summary, null, 2),
      "utf8"
    );
    console.log(`\n=== 7.7 Performance summary (${mode}) ===`);
    for (const [page, data] of Object.entries(summary.beforeAfter)) {
      console.log(
        `${page}: before LCP=${data.before.medianLcpMs}ms img=${data.before.medianImageBytes}B | after LCP=${data.after.medianLcpMs}ms img=${data.after.medianImageBytes}B`
      );
    }
    console.log(
      `fetchPriority A/B: off=${summary.fetchPriorityAb.off.medianLcpMs}ms high=${summary.fetchPriorityAb.high.medianLcpMs}ms -> ${summary.fetchPriorityAb.decision}`
    );
    return summary;
  } finally {
    if (beforeServer) await beforeServer.stop().catch(() => {});
    if (highServer) await highServer.stop().catch(() => {});
    if (prodHeadServer) await prodHeadServer.stop().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    removeWorktree(pre73Worktree);
    if (highWorktree) removeWorktree(highWorktree);
  }
}
