import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from "express";

const MB = 1024 * 1024;

export const DEFAULT_BODY_LIMIT_BYTES = 1 * MB;
export const STOREFRONT_UPLOAD_BODY_LIMIT_BYTES = 9 * MB;
export const PRODUCT_CREATE_BODY_LIMIT_BYTES = 140 * MB;

const UPLOAD_PROCEDURE_LIMITS: Readonly<Record<string, number>> = {
  "products.create": PRODUCT_CREATE_BODY_LIMIT_BYTES,
  "storefront.uploadAsset": STOREFRONT_UPLOAD_BODY_LIMIT_BYTES,
};

export function parseTrpcProcedureNames(path: string): string[] {
  const prefix = "/api/trpc/";
  if (!path.startsWith(prefix)) return [];
  let segment = path.slice(prefix.length);
  const query = segment.indexOf("?");
  if (query >= 0) segment = segment.slice(0, query);
  const hash = segment.indexOf("#");
  if (hash >= 0) segment = segment.slice(0, hash);
  const slash = segment.indexOf("/");
  if (slash >= 0) segment = segment.slice(0, slash);
  try {
    segment = decodeURIComponent(segment);
  } catch {
    // Keep the raw segment if it is not valid percent-encoding.
  }
  return segment
    .split(",")
    .map(part => part.trim())
    .filter(Boolean);
}

export function resolveUploadBodyLimit(req: {
  method?: string;
  path?: string;
}): number | null {
  if ((req.method ?? "").toUpperCase() !== "POST") return null;
  const names = parseTrpcProcedureNames(req.path ?? "");
  if (!names.length) return null;
  let limit: number | null = null;
  for (const name of names) {
    const candidate = UPLOAD_PROCEDURE_LIMITS[name];
    if (candidate && (limit === null || candidate > limit)) limit = candidate;
  }
  return limit;
}

export type BodyLimitMiddlewareOptions = {
  authenticate?: (req: Request) => Promise<boolean> | boolean;
};

export function createBodyLimitMiddleware(
  options: BodyLimitMiddlewareOptions = {}
): RequestHandler {
  const jsonParsers = new Map<number, RequestHandler>();
  const jsonParserFor = (limit: number): RequestHandler => {
    let parser = jsonParsers.get(limit);
    if (!parser) {
      parser = express.json({ limit });
      jsonParsers.set(limit, parser);
    }
    return parser;
  };
  const defaultJson = express.json({ limit: DEFAULT_BODY_LIMIT_BYTES });
  const defaultUrlencoded = express.urlencoded({
    limit: DEFAULT_BODY_LIMIT_BYTES,
    extended: true,
  });

  return function bodyLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    const uploadLimit = resolveUploadBodyLimit(req);
    if (uploadLimit !== null) {
      if (!options.authenticate) {
        jsonParserFor(uploadLimit)(req, res, next);
        return;
      }
      void Promise.resolve()
        .then(() => options.authenticate!(req))
        .then(authorized => {
          if (!authorized) {
            res.status(401).json({ error: "Unauthorized" });
            return;
          }
          jsonParserFor(uploadLimit)(req, res, next);
        })
        .catch(() => {
          res.status(401).json({ error: "Unauthorized" });
        });
      return;
    }
    defaultJson(req, res, error => {
      if (error) {
        next(error);
        return;
      }
      defaultUrlencoded(req, res, next);
    });
  };
}

export function bodyLimitErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) {
  const candidate = err as {
    type?: string;
    status?: number;
    statusCode?: number;
  } | null;
  const status = candidate?.status ?? candidate?.statusCode;
  if (candidate?.type === "entity.too.large" || status === 413) {
    res.status(413).json({ error: "حجم الطلب كبير جداً." });
    return;
  }
  next(err);
}
