// Minimal, dependency-free multipart/form-data parser used by the WhatsApp
// media upload routes. It streams the raw request into memory with a hard byte
// cap enforced WHILE reading, so oversized uploads are rejected before the full
// body can be buffered. It never trusts the client-declared MIME type; callers
// validate magic bytes separately.

import type { IncomingMessage } from "http";

export interface UploadedFile {
  buffer?: Buffer;
  filepath?: string;
  originalFilename: string;
  mimetype: string;
  size: number;
}

export interface ParsedForm {
  fields: Record<string, string>;
  files: Record<string, UploadedFile>;
}

export class PayloadTooLargeError extends Error {
  readonly statusCode = 413;
  constructor(message = "حجم الملف كبير جداً.") {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

interface ParsedPart {
  headers: Record<string, string>;
  contentDisposition: Record<string, string>;
  data: Buffer;
}

const DEFAULT_MAX_FORM_BYTES = 25 * 1024 * 1024;

function extractBoundary(contentType: string | undefined): string | null {
  if (!contentType) return null;
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const boundary = match?.[1] ?? match?.[2];
  return boundary ? boundary.trim() : null;
}

function collectBody(
  request: IncomingMessage,
  maxBytes: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const cleanup = () => {
      request.off("data", onData);
      request.off("end", onEnd);
      request.off("error", onError);
    };

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      // Stop reading immediately instead of draining/ignoring the rest. The
      // route answers 413 with `Connection: close` and destroys the request
      // after the response is flushed.
      try {
        request.pause?.();
      } catch {
        // ignore pause failure
      }
      reject(error);
    };

    function onData(chunk: Buffer | string) {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buffer.length;
      if (total > maxBytes) {
        fail(new PayloadTooLargeError());
        return;
      }
      chunks.push(buffer);
    }

    function onEnd() {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(Buffer.concat(chunks, total));
    }

    function onError(error: Error) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    }

    request.on("data", onData);
    request.on("error", onError);
    request.on("end", onEnd);
  });
}

function parseDispositionHeader(
  raw: string
): { params: Record<string, string>; value: string } {
  const params: Record<string, string> = {};
  const parts = raw.split(";").map(part => part.trim());
  const value = parts.shift() ?? "";
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    const rawValue = part.slice(eq + 1).trim();
    const cleaned = rawValue.replace(/^"|"$/g, "");
    if (key) params[key] = cleaned;
  }
  return { params, value };
}

function parseHeaders(headerText: string): ParsedPart["headers"] {
  const headers: ParsedPart["headers"] = {};
  const lines = headerText.split(/\r\n/);
  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key) headers[key] = value;
  }
  return headers;
}

function splitParts(body: Buffer, boundary: string): ParsedPart[] {
  const parts: ParsedPart[] = [];
  const delimiter = Buffer.from(`--${boundary}`);
  let index = body.indexOf(delimiter);
  while (index !== -1) {
    let cursor = index + delimiter.length;
    // Closing delimiter "--boundary--"
    if (body[cursor] === 0x2d && body[cursor + 1] === 0x2d) break;
    // Expect CRLF right after "--boundary"
    if (!(body[cursor] === 0x0d && body[cursor + 1] === 0x0a)) {
      index = body.indexOf(delimiter, cursor);
      continue;
    }
    cursor += 2;
    const headerEnd = body.indexOf(Buffer.from("\r\n\r\n"), cursor);
    if (headerEnd === -1) break;
    const headerText = body.subarray(cursor, headerEnd).toString("utf8");
    cursor = headerEnd + 4;
    const next = body.indexOf(delimiter, cursor);
    if (next === -1) break;
    let dataEnd = next;
    // Strip the trailing CRLF that precedes the next boundary marker
    if (dataEnd - 2 >= cursor && body[dataEnd - 2] === 0x0d && body[dataEnd - 1] === 0x0a) {
      dataEnd -= 2;
    }
    const data = body.subarray(cursor, dataEnd);
    const headers = parseHeaders(headerText);
    const disposition = parseDispositionHeader(
      headers["content-disposition"] ?? ""
    );
    parts.push({ headers, contentDisposition: disposition.params, data });
    index = next;
  }
  return parts;
}

export async function parseFormData(
  request: IncomingMessage,
  options: { maxBytes?: number } = {}
): Promise<ParsedForm> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_FORM_BYTES;
  const boundary = extractBoundary(request.headers["content-type"]);
  if (!boundary)
    throw new Error(
      "تعذر قراءة الملف: ترويسة Content-Type لا تحتوي على boundary صالح."
    );
  const body = await collectBody(request, maxBytes);
  const fields: Record<string, string> = {};
  const files: Record<string, UploadedFile> = {};
  for (const part of splitParts(body, boundary)) {
    const name = part.contentDisposition.name ?? "";
    if (!name) continue;
    if (part.contentDisposition.filename !== undefined) {
      files[name] = {
        buffer: part.data,
        originalFilename: part.contentDisposition.filename,
        mimetype: part.headers["content-type"] ?? "application/octet-stream",
        size: part.data.length,
      };
    } else {
      fields[name] = part.data.toString("utf8").replace(/\r?\n$/, "");
    }
  }
  return { fields, files };
}
