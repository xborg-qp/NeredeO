// Sade: Linux portable BASLAT/DURDUR betiklerinin gerçek bir paket iskeletinde çalıştığını doğrular.
// Teknik: Geçici pakette Node symlink'i, sahte idle-server.js ve şablon DB kurulur; başlatma env/PID/şifre sözleşmesi ve durdurma temizliği ölçülür.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPTS = path.join(process.cwd(), "scripts", "portable");
const TEMP_ROOT = "/tmp/opencode";
const cleanup: string[] = [];

const FAKE_IDLE_SERVER = `
const fs = require("fs");
fs.writeFileSync(process.env.NEREDEO_ENV_DUMP, JSON.stringify({
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  HOSTNAME: process.env.HOSTNAME,
  PORT: process.env.PORT,
  DATABASE_URL: process.env.DATABASE_URL,
  NEREDEO_DATA_DIR: process.env.NEREDEO_DATA_DIR,
  NEREDEO_UPLOADS_DIR: process.env.NEREDEO_UPLOADS_DIR,
  NEREDEO_SECURE_COOKIES: process.env.NEREDEO_SECURE_COOKIES,
}));
setInterval(() => {}, 1000);
`;

function makePackage(withDb: boolean): string {
  const root = mkdtempSync(path.join(TEMP_ROOT, "neredeo-launcher-test-"));
  cleanup.push(root);

  mkdirSync(path.join(root, "runtime", "node", "bin"), { recursive: true });
  symlinkSync(process.execPath, path.join(root, "runtime", "node", "bin", "node"));
  mkdirSync(path.join(root, "app"), { recursive: true });
  mkdirSync(path.join(root, "prisma"), { recursive: true });
  mkdirSync(path.join(root, "data", "db"), { recursive: true });

  writeFileSync(path.join(root, "prisma", "schema.prisma"), "// test\n");
  writeFileSync(path.join(root, "data", "db", "template.db"), "");
  if (withDb) writeFileSync(path.join(root, "data", "db", "app.db"), "marker");
  writeFileSync(path.join(root, "app", "server.js"), "// fake standalone\n");
  writeFileSync(path.join(root, "app", "idle-server.js"), FAKE_IDLE_SERVER);
  execFileSync("cp", [path.join(SCRIPTS, "start.sh"), path.join(root, "BASLAT.sh")]);
  execFileSync("cp", [path.join(SCRIPTS, "stop.sh"), path.join(root, "DURDUR.sh")]);
  return root;
}

function sleep(ms = 100): void {
  execFileSync("sleep", [String(ms / 1000)]);
}

function start(root: string): { envDump: string; password: string; pid: number } {
  const envDump = path.join(root, "env.json");
  execFileSync("bash", ["BASLAT.sh"], {
    cwd: root,
    env: { ...process.env, NEREDEO_OPEN_BROWSER: "0", NEREDEO_ENV_DUMP: envDump },
    stdio: "pipe",
    timeout: 15000,
  });
  for (let i = 0; i < 50 && !existsSync(envDump); i += 1) sleep();
  expect(existsSync(envDump)).toBe(true);

  const pidFile = path.join(root, "data", "run", "neredeo.pid");
  for (let i = 0; i < 50 && !existsSync(pidFile); i += 1) sleep();
  expect(existsSync(pidFile)).toBe(true);
  const pid = Number(readFileSync(pidFile, "utf8").trim());

  const password = readFileSync(path.join(root, "data", "admin-password.txt"), "utf8");
  return { envDump, password, pid };
}

function stop(root: string, pid: number): void {
  execFileSync("bash", ["DURDUR.sh"], { cwd: root, env: process.env, stdio: "pipe", timeout: 15000 });
  let alive = true;
  for (let i = 0; i < 50 && alive; i += 1) {
    try {
      process.kill(pid, 0);
      sleep();
    } catch {
      alive = false;
    }
  }
  expect(alive).toBe(false);
  expect(existsSync(path.join(root, "data", "run", "neredeo.pid"))).toBe(false);
}

afterEach(() => {
  for (const root of cleanup.splice(0)) {
    const pidFile = path.join(root, "data", "run", "neredeo.pid");
    if (existsSync(pidFile)) {
      try {
        process.kill(Number(readFileSync(pidFile, "utf8").trim()), "SIGKILL");
      } catch {
        // Süreç zaten kapalı.
      }
    }
    rmSync(root, { recursive: true, force: true });
  }
});

describe("Linux portable başlat/durdur", () => {
  it("BASLAT rastgele şifre ve doğru env ile başlatır, mevcut DB'yi korur, DURDUR temizler", () => {
    const root = makePackage(true);
    const { envDump, password, pid } = start(root);
    const env = JSON.parse(readFileSync(envDump, "utf8")) as Record<string, string>;

    expect(password).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(env.ADMIN_PASSWORD).toBe(password);
    expect(env.HOSTNAME).toBe("0.0.0.0");
    expect(env.PORT).toBe("3000");
    expect(env.DATABASE_URL).toContain("/data/db/app.db");
    expect(env.NEREDEO_UPLOADS_DIR).toContain("/data/uploads");
    expect(env.NEREDEO_SECURE_COOKIES).toBe("0");
    expect(readFileSync(path.join(root, "data", "db", "app.db"), "utf8")).toBe("marker");
    expect(existsSync(path.join(root, "data", "logs", "neredeo.log"))).toBe(true);

    stop(root, pid);
  });

  it("DB yoksa şablondan kopyalar ve her pakette farklı şifre üretir", () => {
    const first = makePackage(false);
    const second = makePackage(false);
    const a = start(first);
    const b = start(second);

    expect(existsSync(path.join(first, "data", "db", "app.db"))).toBe(true);
    expect(a.password).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(b.password).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(a.password).not.toBe(b.password);

    stop(first, a.pid);
    stop(second, b.pid);
  });
});
