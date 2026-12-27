import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

describe("deployment artifacts contract", () => {
  it("documents all required production environment variables", () => {
    const env = read(".env.example");
    for (const key of [
      "NODE_ENV=",
      "PORT=",
      "HOST=",
      "APP_BASE_DOMAIN=",
      "DATABASE_URL=",
      "TRUST_PROXY=",
      "ALLOW_PUBLIC_REGISTRATION=false",
      "GOOGLE_LOGIN_ENABLED=false",
      "AI_FEATURES_ENABLED=false",
      "CRON_SECRET=",
      "JWT_SECRET=",
      "SECRETS_ENCRYPTION_KEY=",
      "MEDIA_SIGNING_KEY=",
    ]) {
      expect(env).toContain(key);
    }
  });

  it("ships a hardened systemd unit bound to the env file and file_storage", () => {
    const unit = read("deploy/systemd/abdou-store.service");
    expect(unit).toContain("EnvironmentFile=/etc/abdou-store/abdou-store.env");
    expect(unit).toContain("WorkingDirectory=/opt/abdou-store");
    expect(unit).toContain("ExecStart=/usr/bin/node /opt/abdou-store/dist/index.js");
    expect(unit).toContain("ReadWritePaths=/opt/abdou-store/file_storage");
    expect(unit).toContain("/opt/abdou-store/.ai-usage");
    expect(unit).toContain("User=abdou");
    expect(unit).toContain("Restart=always");
  });

  it("configures HTTPS, upload size and proxy headers for Caddy and nginx", () => {
    const caddy = read("deploy/Caddyfile.example");
    expect(caddy).toContain("shop.example.com");
    expect(caddy).toContain("reverse_proxy 127.0.0.1:3000");
    expect(caddy).toContain("max_size 150MB");
    expect(caddy).toContain("X-Forwarded-Proto");

    const nginx = read("deploy/nginx.conf.example");
    expect(nginx).toContain("listen 443 ssl");
    expect(nginx).toContain("ssl_certificate");
    expect(nginx).toContain("client_max_body_size 150m");
    expect(nginx).toContain("proxy_pass http://127.0.0.1:3000;");
    expect(nginx).toContain("X-Forwarded-Proto");
  });

  it("ships cron entries for scheduled sync and nightly backup", () => {
    const cron = read("deploy/crontab.example");
    expect(cron).toContain("run-scheduled.sh");
    expect(cron).toContain("forshipSync");
    expect(cron).toContain("metaAdsSync <TASK_UID>");
    expect(cron).toContain("deploy/backup/backup.sh");
    const runner = read("deploy/cron/run-scheduled.sh");
    expect(runner).toContain("x-cron-secret");
    expect(runner).toContain("CRON_SECRET");
  });

  it("backup scripts are portable (no Windows paths) and verify off-server copies", () => {
    const files = [
      "deploy/backup/backup.sh",
      "deploy/backup/restore-drill.sh",
      "scripts/db-backup.mjs",
      "scripts/db-restore-check.mjs",
      "scripts/db-restore-inplace.mjs",
    ];
    for (const file of files) {
      const text = read(file);
      expect(text, file).not.toMatch(/[A-Za-z]:[\\/](dev|Users|Windows)/);
      expect(text, file).not.toContain("C:/dev");
      expect(text, file).not.toContain("EASY TECH");
    }
    const backup = read("deploy/backup/backup.sh");
    expect(backup).toContain("BACKUP_REMOTE");
    expect(backup).toContain("rsync");
    expect(backup).toContain("ssh");
    expect(backup).toContain("sha256sum");
    expect(backup).toContain("file_storage");
    expect(backup).toContain("db-backup.mjs");

    const drill = read("deploy/backup/restore-drill.sh");
    expect(drill).toContain("sha256sum -c SHA256SUMS");
    expect(drill).toContain("db-restore-check.mjs");
    expect(drill).toContain("--manifest");
    expect(drill).toContain("RESTORE_FROM_REMOTE");
    expect(drill).toContain("RESTORE DRILL PASS");

    const backupEnv = read("deploy/backup.env.example");
    expect(backupEnv).toContain("BACKUP_REMOTE=");
    expect(backupEnv).not.toMatch(/[A-Za-z]:[\\/](dev|Users|Windows)/);
  });

  it("deploy guide covers empty-server setup, create-owner, post-deploy checks and rollback", () => {
    const doc = read("docs/deploy.md");
    for (const needle of [
      "bootstrap-db.mjs",
      "create-owner.ts",
      "TRUST_PROXY=1",
      "150MB",
      "restore-drill.sh",
      "backup.sh",
      "فحص ما بعد النشر",
      "التراجع",
      "phase-8.4-store-public-settings.md",
      "sslip.io",
      "gcloud compute instances create",
      "gcloud compute firewall-rules create",
      "abdou_store_dev",
    ]) {
      expect(doc).toContain(needle);
    }
    expect(doc).not.toContain("C:/dev");
  });
});
