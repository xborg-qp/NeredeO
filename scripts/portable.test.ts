// Sade: Paket içi portable betiklerin aktarıldığını ve kök dizinin temiz kaldığını doğrular.
// Teknik: readFileSync ile paket yolları sözleşmesi sabit değerlerle karşılaştırılır, execFileSync("bash", ["-n", dosya]) sözdizimini doğrular; kök betiklerinin olmaması ve .gitignore satırı da kontrol edilir.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const PORTABLE_DIR = path.join(ROOT, "scripts", "portable");
const NAMES = ["start.sh", "stop.sh"];

function read(name: string): string {
  return readFileSync(path.join(PORTABLE_DIR, name), "utf8");
}

describe("portable betikler ve kök düzeni", () => {
  it("iki portable betikte Sade/Teknik notu ve geçerli bash sözdizimi var", () => {
    for (const name of NAMES) {
      const src = read(name);
      const [, sade, teknik] = src.split(/\r?\n/).slice(0, 3);
      expect(sade.startsWith("# Sade:")).toBe(true);
      expect(teknik.startsWith("# Teknik:")).toBe(true);
      expect(() => execFileSync("bash", ["-n", path.join(PORTABLE_DIR, name)])).not.toThrow();
    }
  });

  it("başlatma betiği paket içi Node, uygulama, veri ve migration yollarını koruyor", () => {
    const src = read("start.sh");

    expect(src).toContain('NODE_BIN="${ROOT}/runtime/node/bin/node"');
    expect(src).toContain('SERVER_JS="${APP_DIR}/server.js"');
    expect(src).toContain('DB_DIR="${DATA_DIR}/db"');
    expect(src).toContain('RUN_DIR="${DATA_DIR}/run"');
    expect(src).toContain('PID_FILE="${RUN_DIR}/neredeo.pid"');
    expect(src).toContain('MIGRATIONS_DIR="${PRISMA_DIR}/migrations"');
  });

  it("başlatma idle sarmalayıcısını ve rastgele şifre dosyasını kullanır", () => {
    const src = read("start.sh");

    expect(src).toContain('IDLE_SERVER_JS="${APP_DIR}/idle-server.js"');
    expect(src).toContain('PASSWORD_FILE="${DATA_DIR}/admin-password.txt"');
    expect(src).toContain('TEMPLATE_DB="${DB_DIR}/template.db"');
    expect(src).toContain('HOSTNAME="${BIND_HOST:-0.0.0.0}"');
    expect(src).toContain("NEREDEO_OPEN_BROWSER");
    expect(src).toContain('if [ -d "${SCRIPT_DIR}/app" ]');
  });

  it("durdurma betiği paket PID dosyasını temizliyor", () => {
    const src = read("stop.sh");

    expect(src).toContain('PID_FILE="${RUN_DIR}/neredeo.pid"');
    expect(src).toContain("kill -9");
    expect(src).toContain("rm -f");
  });

  it("kök dizinde başlatma betiği kalmadı", () => {
    for (const name of ["start-windows.bat", "stop-windows.bat", "start-linux.sh", "stop-linux.sh"]) {
      expect(existsSync(path.join(ROOT, name))).toBe(false);
    }
  });

  it("çalışma zamanı dizini git tarafından yok sayılıyor", () => {
    const ignore = readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    expect(ignore).toContain("scripts/dev/.run/");
  });
});

// Sade: Boş veya boşluklu idle ortam değişkenleri varsayılan süreleri kullanmalı; açık 0 kapatmayı devre dışı bırakmalı.
// Teknik: idle-server.js geçici dizine kopyalanıp sahte idle-guard/server ile çalıştırılır; createIdleGuard seçenekleri stdout'tan okunur.
describe("idle sarmalayıcı ortam değişkenleri", () => {
  function capturedIdleConfig(overrides: Record<string, string>): { idleMs: number; checkMs: number } {
    const dir = mkdtempSync(path.join(tmpdir(), "neredeo-idle-env-"));
    writeFileSync(
      path.join(dir, "idle-guard.js"),
      "module.exports.createIdleGuard = (opts) => process.stdout.write(JSON.stringify({ idleMs: opts.idleMs, checkMs: opts.checkMs }));\n"
    );
    writeFileSync(path.join(dir, "server.js"), "");
    writeFileSync(
      path.join(dir, "idle-server.js"),
      readFileSync(path.join(ROOT, "scripts", "package", "idle-server.js"))
    );

    const childEnv = { ...process.env };
    delete childEnv.NEREDEO_IDLE_MINUTES;
    delete childEnv.NEREDEO_IDLE_CHECK_MS;
    Object.assign(childEnv, overrides);

    const output = execFileSync(process.execPath, [path.join(dir, "idle-server.js")], {
      env: childEnv,
      encoding: "utf8",
    });
    return JSON.parse(output.trim());
  }

  it("boş/boşluklu dakika boş sayılır ve 60 dakikaya düşer; açık 0 kapatmayı devre dışı bırakır", () => {
    expect(capturedIdleConfig({ NEREDEO_IDLE_MINUTES: "" })).toEqual({
      idleMs: 60 * 60 * 1000,
      checkMs: 30000,
    });
    expect(capturedIdleConfig({ NEREDEO_IDLE_MINUTES: "  \t " }).idleMs).toBe(60 * 60 * 1000);

    expect(capturedIdleConfig({ NEREDEO_IDLE_CHECK_MS: "" })).toEqual({
      idleMs: 60 * 60 * 1000,
      checkMs: 30000,
    });
    expect(capturedIdleConfig({ NEREDEO_IDLE_CHECK_MS: " \t" }).checkMs).toBe(30000);

    expect(capturedIdleConfig({ NEREDEO_IDLE_MINUTES: "0" })).toEqual({
      idleMs: 0,
      checkMs: 30000,
    });
  });
});
