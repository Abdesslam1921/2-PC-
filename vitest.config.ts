import { defineConfig } from "vitest/config";
import os from "node:os";
import path from "node:path";

const templateRoot = path.resolve(import.meta.dirname);
// jsdom UI tests are CPU-heavy. Capping workers prevents oversubscription that
// previously starved timer-based queries in the heaviest files (the real cause
// behind the removed per-test timeout workarounds).
const maxWorkers = Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2)));

export default defineConfig({
  root: templateRoot,
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
      streamdown: path.resolve(
        templateRoot,
        "client",
        "src",
        "test-mocks",
        "streamdown.tsx"
      ),
    },
  },
  test: {
    environment: "node",
    maxWorkers,
    include: [
      "server/**/*.test.ts",
      "server/**/*.spec.ts",
      "client/src/**/*.test.ts",
      "client/src/**/*.spec.ts",
      "client/src/**/*.test.tsx",
      "client/src/**/*.spec.tsx",
    ],
  },
});
