// Read-only scan of the local storage for files with dangerous extensions that
// could have been served inline before the /manus-storage header hardening.
// Supports `--json` for machine-readable output and `--root <dir>` for a
// custom storage root. Never writes or deletes anything.

import fs from "fs";
import path from "path";
import { LOCAL_STORAGE_ROOT } from "../server/_core/storagePaths";

const DANGEROUS_EXTENSIONS = new Set([".html", ".htm", ".svg", ".js", ".xml"]);

function argValue(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index !== -1 && process.argv[index + 1]
    ? process.argv[index + 1]
    : null;
}

const root = path.resolve(argValue("--root") ?? LOCAL_STORAGE_ROOT);
const asJson = process.argv.includes("--json");

type Finding = {
  key: string;
  extension: string;
  bytes: number;
  modifiedAt: string;
};

function scan(): Finding[] {
  if (!fs.existsSync(root)) return [];
  const findings: Finding[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      if (!DANGEROUS_EXTENSIONS.has(ext)) continue;
      const stat = fs.statSync(full);
      findings.push({
        key: path.relative(root, full).split(path.sep).join("/"),
        extension: ext,
        bytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      });
    }
  };
  walk(root);
  return findings.sort((a, b) => a.key.localeCompare(b.key));
}

const findings = scan();
const byExtension: Record<string, { count: number; bytes: number }> = {};
for (const item of findings) {
  const bucket = byExtension[item.extension] ?? { count: 0, bytes: 0 };
  bucket.count += 1;
  bucket.bytes += item.bytes;
  byExtension[item.extension] = bucket;
}
const totalBytes = findings.reduce((sum, item) => sum + item.bytes, 0);

const report = {
  root,
  readOnly: true,
  scannedExtensions: Array.from(DANGEROUS_EXTENSIONS),
  totalFiles: findings.length,
  totalBytes,
  byExtension,
  findings,
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Storage root: ${root} (read-only scan)`);
  console.log(`Dangerous-extension files: ${findings.length} (${totalBytes} bytes)`);
  for (const [ext, bucket] of Object.entries(byExtension)) {
    console.log(`  ${ext}: ${bucket.count} file(s), ${bucket.bytes} bytes`);
  }
  for (const item of findings) {
    console.log(`  ${item.key} — ${item.bytes} bytes — ${item.modifiedAt}`);
  }
  if (findings.length === 0) console.log("  (none)");
}
