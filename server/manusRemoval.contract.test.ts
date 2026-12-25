import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry.startsWith(".")) {
      continue;
    }
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (
      /\.(ts|tsx)$/.test(entry) &&
      !/\.test\.tsx?$/.test(entry)
    ) {
      out.push(full);
    }
  }
  return out;
}

describe("Manus SDK removal contract", () => {
  it("deletes the Manus SDK/OAuth code and unused browser key assets", () => {
    expect(existsSync(path.join(root, "server/_core/sdk.ts"))).toBe(false);
    expect(existsSync(path.join(root, "server/_core/oauth.ts"))).toBe(false);
    expect(existsSync(path.join(root, "server/_core/types/manusTypes.ts"))).toBe(
      false
    );
    expect(existsSync(path.join(root, "client/src/components/Map.tsx"))).toBe(
      false
    );
    expect(existsSync(path.join(root, "client/src/const.ts"))).toBe(false);
    expect(
      existsSync(path.join(root, "client/src/components/ManusDialog.tsx"))
    ).toBe(false);
  });

  it("has no remaining references to Manus SDK auth or the browser Forge key", () => {
    const files = [
      ...listSourceFiles(path.join(root, "server")),
      ...listSourceFiles(path.join(root, "client/src")),
    ];
    const hits: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      if (
        /VITE_FRONTEND_FORGE_API_KEY|sdk\.authenticateRequest|registerOAuthRoutes|from ["']\.\/sdk["']|from ["']\.\.\/_core\/sdk["']/.test(
          source
        )
      ) {
        hits.push(path.relative(root, file));
      }
    }
    expect(hits).toEqual([]);
  });
});
