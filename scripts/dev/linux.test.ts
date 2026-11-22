// Sade: Linux başlatma betiklerinin yeni konum ve mod sözleşmesini doğrular.
// Teknik: readFileSync ile içerikler, sabit komut dizileriyle karşılaştırılır; execFileSync("bash", ["-n", dosya]) sözdizimini doğrular. Statik sözleşme testidir; gerçek sunucu çalıştırması kapsam dışıdır.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DEV_DIR = path.join(process.cwd(), "scripts", "dev");
const NAMES = ["start-linux.sh", "start-dev-linux.sh", "stop-linux.sh"];

function read(name: string): string {
  return readFileSync(path.join(DEV_DIR, name), "utf8");
}

describe("Linux başlatma betikleri", () => {
  it("üç dosyanın tamamında shebang ve kısa Sade/Teknik notu var", () => {
    for (const name of NAMES) {
      const [shebang, sade, teknik] = read(name).split(/\r?\n/).slice(0, 3);
      expect(shebang).toBe("#!/usr/bin/env bash");
      expect(sade.startsWith("# Sade:")).toBe(true);
      expect(teknik.startsWith("# Teknik:")).toBe(true);
    }
  });

  it("production betiği köke geçer, migration yapar ve production sunucusunu başlatır", () => {
    const src = read("start-linux.sh");

    expect(src).toContain('cd "$(dirname "$0")/../.."');
    expect(src).toContain("npm ci");
    expect(src).toContain("npm install");
    expect(src).toContain("npx prisma migrate deploy");
    expect(src).toContain("npm run build");
    expect(src).toContain(".next/BUILD_ID");
    expect(src).toContain("npm run start");
    expect(src).toContain("scripts/dev/.run");
    expect(src).toContain("neredeo.pid");
    expect(src).toContain("neredeo.log");
    expect(src).not.toContain("npm run dev");
  });

  it("geliştirme betiği köke geçer, migration yapar ve dev sunucusunu başlatır", () => {
    const src = read("start-dev-linux.sh");

    expect(src).toContain('cd "$(dirname "$0")/../.."');
    expect(src).toContain("npm ci");
    expect(src).toContain("npx prisma migrate deploy");
    expect(src).toContain("npm run dev");
    expect(src).toContain("scripts/dev/.run");
    expect(src).not.toContain("npm run start");
  });

  it("durdurma betiği kayıtlı PID'yi nazikçe, sonra zorla sonlandırır", () => {
    const src = read("stop-linux.sh");

    expect(src).toContain("scripts/dev/.run");
    expect(src).toContain("neredeo.pid");
    expect(src).toContain("kill -9");
    expect(src).toContain("rm -f");
  });

  it("üç betiğin bash sözdizimi geçerli", () => {
    for (const name of NAMES) {
      expect(() => execFileSync("bash", ["-n", path.join(DEV_DIR, name)])).not.toThrow();
    }
  });
});
