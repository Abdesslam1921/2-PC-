import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ARTIFACTS_ROOT, ROOT, ensureArtifactsDir } from "./config";

export type ServerHandle = {
  port: number;
  baseUrl: string;
  child: ChildProcess;
  logFile: string;
  stop: () => Promise<void>;
};

function tail(text: string, max = 4000) {
  return text.length > max ? text.slice(-max) : text;
}

export async function startServer(options: {
  port: number;
  entry?: string;
  cwd?: string;
  env?: Record<string, string | undefined>;
  label?: string;
}): Promise<ServerHandle> {
  const cwd = options.cwd ?? ROOT;
  const entry = options.entry ?? path.join(cwd, "server", "_core", "index.ts");
  const label = options.label ?? "server";
  const logDir = ensureArtifactsDir("logs");
  const logFile = path.join(logDir, `${label}-${options.port}.log`);
  const out = fs.createWriteStream(logFile);
  const tsxCli = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    PORT: String(options.port),
    ...(options.env ?? {}),
  };
  if (options.port !== Number(process.env.PORT)) {
    // PORT is already set explicitly above; protect against undefined override.
    env.PORT = String(options.port);
  }
  const child = spawn(process.execPath, [tsxCli, entry], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  let output = "";
  let exited = false;
  const onData = (chunk: Buffer) => {
    const text = chunk.toString();
    output += text;
    out.write(text);
  };
  child.stdout?.on("data", onData);
  child.stderr?.on("data", onData);
  child.on("exit", () => {
    exited = true;
  });

  const expected = `Server running on http://localhost:${options.port}/`;
  const deadline = Date.now() + 120_000;
  let ready = false;
  while (Date.now() < deadline) {
    if (exited) {
      out.end();
      throw new Error(
        `[${label}] server exited before ready.\n${tail(output)}`
      );
    }
    const match = output.match(/Server running on http:\/\/localhost:(\d+)\//);
    if (match) {
      if (Number(match[1]) !== options.port) {
        throw new Error(
          `[${label}] server chose port ${match[1]} instead of requested ${options.port}.\n${tail(output)}`
        );
      }
      try {
        const response = await fetch(`http://localhost:${options.port}/login`, {
          redirect: "manual",
        });
        if (response.status < 500) {
          ready = true;
          break;
        }
      } catch {
        /* keep polling */
      }
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) {
    await stopChild(child);
    out.end();
    throw new Error(
      `[${label}] server did not become ready on port ${options.port}.\n${tail(output)}`
    );
  }
  if (!output.includes(expected)) {
    throw new Error(
      `[${label}] missing readiness log line "${expected}".\n${tail(output)}`
    );
  }

  let stopped = false;
  return {
    port: options.port,
    baseUrl: `http://localhost:${options.port}`,
    child,
    logFile,
    stop: async () => {
      if (stopped) return;
      stopped = true;
      await stopChild(child);
      out.end();
    },
  };
}

async function stopChild(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } catch {
      /* already gone */
    }
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
  }
  await new Promise<void>(resolve => {
    if (child.exitCode !== null || child.killed) return resolve();
    const timer = setTimeout(() => resolve(), 5000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export function createPre73Worktree(runShort: string) {
  const dir = path.join(path.dirname(ROOT), `abdou-pre73-${runShort}`);
  if (fs.existsSync(dir))
    fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  execFileSync("git", ["worktree", "add", "--detach", dir, "pre-7.3"], {
    cwd: ROOT,
    stdio: "pipe",
  });
  fs.symlinkSync(
    path.join(ROOT, "node_modules"),
    path.join(dir, "node_modules"),
    "junction"
  );
  fs.copyFileSync(path.join(ROOT, ".env"), path.join(dir, ".env"));
  fs.mkdirSync(path.join(dir, "file_storage"), { recursive: true });
  for (const file of [
    "algeria_cities_ecotrack_6e915ae7.json",
    "ecotrack_bureaux_a23a8ab0.json",
  ]) {
    const source = path.join(ROOT, "file_storage", file);
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, path.join(dir, "file_storage", file));
    }
  }
  return dir;
}

export function removePre73Worktree(dir: string) {
  const link = path.join(dir, "node_modules");
  try {
    if (fs.existsSync(link)) fs.rmdirSync(link);
  } catch {
    /* ignore */
  }
  try {
    execFileSync("git", ["worktree", "remove", "--force", dir], {
      cwd: ROOT,
      stdio: "pipe",
    });
  } catch {
    /* fall through to fs removal */
  }
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
  try {
    execFileSync("git", ["worktree", "prune"], { cwd: ROOT, stdio: "pipe" });
  } catch {
    /* ignore */
  }
}

export function writeArtifactLog(name: string, content: string) {
  const logDir = path.join(ARTIFACTS_ROOT, name);
  fs.mkdirSync(path.dirname(logDir), { recursive: true });
  fs.writeFileSync(logDir, content, "utf8");
  return logDir;
}
