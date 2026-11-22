// Sade: Paket içi portable betiklerin aktarıldığını ve kök dizinin temiz kaldığını doğrular.
// Teknik: readFileSync ile paket yolları sözleşmesi sabit değerlerle karşılaştırılır, execFileSync("bash", ["-n", dosya]) sözdizimini doğrular; kök betiklerinin olmaması ve .gitignore satırı da kontrol edilir.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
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

    expect(src).toContain("runtime/node/bin/node");
    expect(src).toContain("app/server.js");
    expect(src).toContain("data/db");
    expect(src).toContain("data/run/neredeo.pid");
    expect(src).toContain("prisma/migrations");
  });

  it("durdurma betiği paket PID dosyasını temizliyor", () => {
    const src = read("stop.sh");

    expect(src).toContain("data/run/neredeo.pid");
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
