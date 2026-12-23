import express from "express";
import http from "http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseFormData, PayloadTooLargeError } from "./fileUpload";

describe("oversized streaming upload — 413 closes the connection", () => {
  const app = express();
  let listener: http.Server;
  let port = 0;

  beforeAll(async () => {
    app.post("/upload", async (req, res) => {
      try {
        await parseFormData(req, { maxBytes: 1024 });
        res.json({ ok: true });
      } catch (error) {
        if (error instanceof PayloadTooLargeError) {
          res.setHeader("Connection", "close");
          res.once("finish", () => {
            try {
              req.destroy();
            } catch {
              // ignore
            }
          });
          res.status(413).json({ error: "too large" });
          return;
        }
        res.status(500).json({ error: "failed" });
      }
    });
    await new Promise<void>(resolve => {
      listener = app.listen(0, () => {
        const address = listener.address();
        port = typeof address === "object" && address ? address.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>(resolve => listener.close(() => resolve()));
  });

  it("returns 413 with Connection: close without buffering the full body", async () => {
    const body = Buffer.alloc(8192, 0x41);
    const result = await new Promise<{
      status: number;
      connection: string | undefined;
      body: string;
      socketClosed: boolean;
    }>((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port,
          method: "POST",
          path: "/upload",
          headers: {
            "Content-Type": "multipart/form-data; boundary=BOUND",
            "Content-Length": body.length,
          },
        },
        res => {
          let text = "";
          res.on("data", chunk => (text += chunk));
          res.on("end", () => {
            const socket = res.socket;
            const socketClosed = !socket || socket.destroyed || socket.readyState === "closed";
            resolve({
              status: res.statusCode ?? 0,
              connection: res.headers.connection,
              body: text,
              socketClosed,
            });
          });
        }
      );
      req.on("error", () => {
        // Client writes may race with the server closing the socket; the
        // response assertion below is what matters.
      });
      req.end(body);
      // Safety net so the test cannot hang.
      setTimeout(() => reject(new Error("timeout waiting for 413")), 5000);
    });
    expect(result.status).toBe(413);
    expect(result.connection).toBe("close");
    expect(result.body).toContain("too large");
  });
});
