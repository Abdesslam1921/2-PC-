import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { applySeoToHtml } from "../seoRoutes";
import { applyStorefrontThemeToHtml } from "../storefrontThemeHtml";
import { applyProductBootToHtml } from "../storefrontBootHtml";
import { applyStorePublicSettingsToHtml } from "../storefrontPublicSettingsHtml";
import { injectAiFeaturesMeta } from "../runtimeFlagsHtml";
import { injectStoreHostMeta } from "../storeHostHtml";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: ["localhost", ".localtest.me"],
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = await applySeoToHtml(req, template, res.locals.store ?? null);
      template = injectAiFeaturesMeta(template);
      template = injectStoreHostMeta(req, template);
      template = await applyStorefrontThemeToHtml(
        req,
        template,
        res.locals.store ?? null,
        { nonce: res.locals.cspNonce }
      );
      template = await applyProductBootToHtml(
        req,
        template,
        res.locals.store ?? null,
        { nonce: res.locals.cspNonce }
      );
      template = applyStorePublicSettingsToHtml(
        req,
        template,
        res.locals.store ?? null
      );
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  // `index: false` is required: otherwise express.static serves index.html
  // directly for "/" and bypasses the per-store SEO injection below.
  const assetsRoot = path.join(distPath, "assets") + path.sep;
  app.use(
    express.static(distPath, {
      index: false,
      setHeaders(res, filePath) {
        // Only Vite's content-hashed build assets are safe to pin for a year.
        // Everything else in the public dir (debug collector, favicon) must be
        // revalidated, because those names are not content-addressed.
        if (filePath.startsWith(assetsRoot)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else {
          res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        }
      },
    })
  );

  // Fall through to index.html, injecting per-store SEO tags into the first
  // HTML response (the SPA body itself stays client-rendered).
  let cachedHtml: string | null = null;
  app.use("*", async (req, res, next) => {
    try {
      cachedHtml ??= await fs.promises.readFile(
        path.resolve(distPath, "index.html"),
        "utf-8"
      );
      const seoHtml = await applySeoToHtml(
        req,
        cachedHtml,
        res.locals.store ?? null
      );
      const runtimeHtml = injectStoreHostMeta(
        req,
        injectAiFeaturesMeta(seoHtml)
      );
      const themedHtml = await applyStorefrontThemeToHtml(
        req,
        runtimeHtml,
        res.locals.store ?? null,
        { nonce: res.locals.cspNonce }
      );
      const bootedHtml = await applyProductBootToHtml(
        req,
        themedHtml,
        res.locals.store ?? null,
        { nonce: res.locals.cspNonce }
      );
      const page = applyStorePublicSettingsToHtml(
        req,
        bootedHtml,
        res.locals.store ?? null
      );
      // The HTML is per-store (title/canonical/OG): it must never be stored by
      // a shared cache unless the cache keys on Host.
      res.setHeader("Cache-Control", "no-store");
      res.vary("Host");
      res.setHeader(
        "X-Store-Id",
        res.locals.store ? String(res.locals.store.id) : "none"
      );
      res.status(200).type("html").send(page);
    } catch (error) {
      next(error);
    }
  });
}
