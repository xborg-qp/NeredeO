// Sade: Windows başlatma betiklerinin yeni konum ve mod sözleşmesini doğrular.
// Teknik: readFileSync ile dosya içerikleri okunur; kök dizine dönüş, bağımlılık/migration komutları, mod komutu ve PID/log yolları elle yazılmış sabitlerle karşılaştırılır. Windows betikleri burada çalıştırılamadığı için davranış yerine sözleşme testi uygulanır.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DEV_DIR = path.join(process.cwd(), "scripts", "dev");

function read(name: string): string {
  return readFileSync(path.join(DEV_DIR, name), "utf8");
}

function firstLines(name: string): string[] {
  return read(name).split(/\r?\n/).slice(0, 2);
}

describe("Windows başlatma betikleri", () => {
  it("üç dosyanın tamamında kısa Sade ve Teknik notu var", () => {
    for (const name of ["start-windows.bat", "start-dev-windows.bat", "stop-windows.bat"]) {
      const [sade, teknik] = firstLines(name);
      expect(sade.startsWith("REM Sade:")).toBe(true);
      expect(teknik.startsWith("REM Teknik:")).toBe(true);
    }
  });

  it("production betiği uygulama köküne geçer, migration yapar ve production sunucusunu başlatır", () => {
    const src = read("start-windows.bat");

    expect(src).toContain('cd /d "%~dp0..\\.."');
    expect(src).toContain("npm ci");
    expect(src).toContain("npm install");
    expect(src).toContain("npx prisma migrate deploy");
    expect(src).toContain("npm run build");
    expect(src).toContain(".next\\BUILD_ID");
    expect(src).toContain("npm run start");
    expect(src).toContain(".run\\neredeo.pid");
    expect(src).toContain(".run\\neredeo.log");
    expect(src).not.toContain("npm run dev");
  });

  it("geliştirme betiği uygulama köküne geçer, migration yapar ve dev sunucusunu başlatır", () => {
    const src = read("start-dev-windows.bat");

    expect(src).toContain('cd /d "%~dp0..\\.."');
    expect(src).toContain("npm ci");
    expect(src).toContain("npx prisma migrate deploy");
    expect(src).toContain("npm run dev");
    expect(src).toContain(".run\\neredeo.pid");
    expect(src).toContain(".run\\neredeo.log");
    expect(src).not.toContain("npm run start");
    expect(src).not.toContain("npm run build");
  });

  it("durdurma betiği PID dosyasını kullanır ve pencere başlığı yedeğini korur", () => {
    const src = read("stop-windows.bat");

    expect(src).toContain(".run\\neredeo.pid");
    expect(src).toContain("taskkill /PID");
    expect(src).toContain("neredeO");
    expect(src).toContain('cd /d "%~dp0..\\.."');
  });
});
