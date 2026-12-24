import "dotenv/config";
import compression from "compression";
import express, { type Response as ExpressResponse } from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { registerDigitalMediaRoute } from "./digitalMedia";
import { registerGoogleOAuthRoutes } from "../googleOAuth";
import { registerGoogleAuthRoutes } from "../googleAuth";
import { registerMetaOAuthRoutes } from "../metaOAuth";
import { consumeDigitalDownload } from "../db";
import { storageGetSignedUrl } from "../storage";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { handleMetaAdsScheduledSync } from "../metaAdsScheduled";
import { handleForshipScheduledSync } from "../forshipScheduled";
import { handleCarrierWebhook } from "../forshipWebhook";
import { syncAllStoresEcotrackStatuses } from "../ecotrackSync";
import { serveStatic, setupVite } from "./vite";
import { ENV } from "./env";
import { assertProductionEnv } from "./productionEnvGuard";
import { applyTrustProxy } from "./trustProxy";
import * as db from "../db";
import { sdk } from "./sdk";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./cookies";
import { resolveStoreByRequest, getActiveStoreForUser } from "./stores";
import { registerSeoRoutes } from "../seoRoutes";
import { registerDevLoginRoute } from "./devLogin";
import { parse as parseCookieHeader } from "cookie";
import { verifySessionToken } from "./auth";
import { bodyLimitErrorHandler, createBodyLimitMiddleware } from "./bodyLimits";
import { parseFormData, PayloadTooLargeError } from "../fileUpload";
import { resolveCallCenterOrderForMedia } from "../callCenterDb";
import { checkRateLimit } from "./rateLimit";
import {
  MAX_WHATSAPP_REQUEST_BYTES,
  WhatsAppUploadError,
  storeWhatsAppMedia,
  verifyWhatsAppOrder,
  WHATSAPP_UPLOAD_RATE_LIMIT,
  WHATSAPP_UPLOAD_RATE_WINDOW_MS,
} from "../whatsappMedia";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  // Express `trust proxy` stays OFF unless TRUST_PROXY is explicitly set.
  applyTrustProxy(app);
  const server = createServer(app);
  // Compress every text response (HTML, JS, CSS, JSON, SVG). Measured on the
  // public storefront: this cuts the entry JS over the wire from ~3.5 MB to
  // ~790 KB gzip before any code splitting is applied.
  app.use(compression());
  // Carrier webhook (ForShip) — registered before the JSON body parser so the
  // exact request bytes are available for HMAC signature verification.
  app.post(
    "/api/webhooks/carrier/:carrierId",
    express.raw({ type: "*/*", limit: "1mb" }),
    handleCarrierWebhook
  );
  app.use(
    createBodyLimitMiddleware({
      authenticate: async req => {
        const cookies = parseCookieHeader(req.headers.cookie ?? "");
        const tokens: string[] = [];
        const appSession = cookies[COOKIE_NAME];
        if (appSession) tokens.push(appSession);
        const legacySession = cookies["session"];
        if (legacySession) tokens.push(legacySession);
        const authHeader = req.headers.authorization;
        if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
          tokens.push(authHeader.slice(7));
        }
        for (const token of tokens) {
          if (await verifySessionToken(token)) return true;
        }
        return false;
      },
    })
  );
  app.use(bodyLimitErrorHandler);

  // Resolve the store from the subdomain (storename.abdou-store.com) for
  // visitors, and stash it on res.locals so the tRPC context can scope
  // public storefront queries to the matching store.
  //
  // Static assets never need the store row. Resolving it for every file turned
  // one storefront visit into dozens of identical `select from stores` queries
  // (measured: 12 on the pre-split bundle, 61 on the split one). Those paths
  // are skipped; `/robots.txt` and `/sitemap.xml` still need the store and are
  // handled below by the SEO routes.
  const storeLookupSkip = [
    /^\/assets\//,
    /^\/manus-storage\//,
    /^\/__manus__\//,
    /^\/favicon\.ico$/i,
    /^\/umami$/i,
  ];
  app.use((req, res, next) => {
    if (storeLookupSkip.some(pattern => pattern.test(req.path))) {
      res.locals.store = null;
      next();
      return;
    }
    void resolveStoreByRequest(req)
      .then(store => {
        res.locals.store = store;
        next();
      })
      .catch(() => {
        res.locals.store = null;
        next();
      });
  });

  // Public SEO endpoints (per-store robots + sitemap).
  registerSeoRoutes(app);

  // DEV LOGIN - local development only (fail-closed outside development).
  registerDevLoginRoute(app);

  const handleWhatsAppUploadError = (
    req: express.Request,
    res: ExpressResponse,
    error: unknown,
    scope: "owner" | "agent"
  ) => {
    if (error instanceof PayloadTooLargeError) {
      // Do not keep reading an oversized body: close the connection once the
      // 413 response is flushed.
      res.setHeader("Connection", "close");
      res.once("finish", () => {
        try {
          req.destroy();
        } catch {
          // ignore destroy failure
        }
      });
      return res.status(413).json({
        error: "حجم الملف كبير جداً. الحد الأقصى 16MB.",
      });
    }
    if (error instanceof WhatsAppUploadError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error(`[whatsapp-upload:${scope}] failed:`, error);
    return res.status(500).json({ error: "تعذر رفع الملف." });
  };

  // File upload endpoint for WhatsApp media (owner dashboard)
  app.post("/api/upload-whatsapp-media", async (req, res) => {
    try {
      // Verify authentication
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const token = authHeader.substring(7);
      const session = await sdk.verifySession(token);
      if (!session) {
        return res.status(401).json({ error: "Invalid token" });
      }
      const user = await db.getUserByOpenId(session.openId);
      if (!user) {
        return res.status(401).json({ error: "Invalid token" });
      }
      const store = await getActiveStoreForUser(user.id, req);
      if (!store) {
        return res.status(400).json({ error: "No store resolved for user" });
      }
      if (
        !checkRateLimit(
          `whatsapp-upload:owner:${user.id}:${store.id}`,
          WHATSAPP_UPLOAD_RATE_LIMIT,
          WHATSAPP_UPLOAD_RATE_WINDOW_MS
        )
      ) {
        return res.status(429).json({
          error: "تم تجاوز عدد مرات الرفع المسموح. حاول بعد قليل.",
        });
      }

      // Parse the form data with a hard streaming byte cap.
      const { fields, files } = await parseFormData(req, {
        maxBytes: MAX_WHATSAPP_REQUEST_BYTES,
      });

      const orderId = Number.parseInt(String(fields.orderId ?? ""), 10);
      if (!orderId || orderId <= 0) {
        return res.status(400).json({ error: "Invalid order ID" });
      }

      // The order must belong to this user's active store before any file is
      // written to storage.
      await verifyWhatsAppOrder(store.id, orderId);

      const fileField = files.file;
      if (!fileField?.buffer) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const result = await storeWhatsAppMedia({
        storeId: store.id,
        orderId,
        buffer: fileField.buffer,
        originalFilename: fileField.originalFilename,
      });

      res.json({
        success: true,
        url: result.url,
        storageKey: result.storageKey,
      });
    } catch (error) {
      return handleWhatsAppUploadError(req, res, error, "owner");
    }
  });

  // Agent-scoped WhatsApp media upload (call-center token, full access only)
  app.post("/api/upload-whatsapp-media-agent", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const token = authHeader.substring(7);
      const { fields, files } = await parseFormData(req, {
        maxBytes: MAX_WHATSAPP_REQUEST_BYTES,
      });
      const orderId = parseInt(fields.orderId as string, 10);
      if (!orderId || orderId <= 0) {
        return res.status(400).json({ error: "Invalid order ID" });
      }
      const context = await resolveCallCenterOrderForMedia(token, orderId);
      if (
        !checkRateLimit(
          `whatsapp-upload:agent:${context.agentId}`,
          WHATSAPP_UPLOAD_RATE_LIMIT,
          WHATSAPP_UPLOAD_RATE_WINDOW_MS
        )
      ) {
        return res.status(429).json({
          error: "تم تجاوز عدد مرات الرفع المسموح. حاول بعد قليل.",
        });
      }
      const fileField = files.file;
      if (!fileField?.buffer) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      const result = await storeWhatsAppMedia({
        storeId: context.storeId,
        orderId,
        buffer: fileField.buffer,
        originalFilename: fileField.originalFilename,
      });
      res.json({
        success: true,
        url: result.url,
        storageKey: result.storageKey,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (error instanceof PayloadTooLargeError || error instanceof WhatsAppUploadError) {
        return handleWhatsAppUploadError(req, res, error, "agent");
      }
      if (/صلاحية|الطلب غير موجود|جلسة/.test(message)) {
        return res.status(401).json({ error: "الطلب غير موجود أو لا تملك صلاحية الوصول إليه." });
      }
      return handleWhatsAppUploadError(req, res, error, "agent");
    }
  });

  registerStorageProxy(app);
  registerDigitalMediaRoute(app);
  registerOAuthRoutes(app);
  registerGoogleOAuthRoutes(app);
  registerGoogleAuthRoutes(app);
  registerMetaOAuthRoutes(app);
  app.post("/api/scheduled/metaAdsSync", handleMetaAdsScheduledSync);
  app.post("/api/scheduled/forshipSync", handleForshipScheduledSync);
  app.get("/api/downloads/:token", async (req, res) => {
    try {
      const token = String(req.params.token ?? "");
      if (!/^[a-f0-9]{64}$/.test(token))
        return res.status(400).json({ message: "رابط التنزيل غير صالح." });
      const download = await consumeDigitalDownload(token);
      const signedUrl = await storageGetSignedUrl(download.storageKey);
      return res.redirect(302, signedUrl);
    } catch (error) {
      return res
        .status(403)
        .json({
          message: error instanceof Error ? error.message : "تعذر بدء التنزيل.",
        });
    }
  });
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);
  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }
  const explicitHost = process.env.HOST?.trim();
  const devOnlyHost =
    process.env.NODE_ENV === "development" ? "127.0.0.1" : undefined;
  const listenHost = explicitHost || devOnlyHost;
  const onListening = () => {
    console.log(`Server running on http://localhost:${port}/`);
  };
  if (listenHost) {
    server.listen(port, listenHost, onListening);
  } else {
    server.listen(port, onListening);
  }
}

/**
 * In-process automatic Ecotrack status polling (spec §5). Runs on a 5-minute
 * interval and once shortly after boot, so tracking stays fresh without the
 * operator pressing "sync". Guarded against overlapping runs.
 */
function startEcotrackAutoSync() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const summary = await syncAllStoresEcotrackStatuses();
      if (summary.synced || summary.delivered || summary.returned || summary.cancelled) {
        console.log(`[ForShip] auto-sync: ${summary.synced} synced · ${summary.delivered} delivered · ${summary.returned} returned · ${summary.cancelled} cancelled`);
      }
    } catch (error) {
      console.warn("[ForShip] auto-sync failed:", error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  const initialDelay = Number(process.env.ECOTRACK_AUTO_SYNC_INITIAL_DELAY_MS ?? 15000);
  const intervalMs = Number(process.env.ECOTRACK_AUTO_SYNC_INTERVAL_MS ?? 5 * 60 * 1000);
  setTimeout(() => void run(), initialDelay);
  setInterval(() => void run(), intervalMs);
}

assertProductionEnv();
startEcotrackAutoSync();
startServer().catch(console.error);