// Sade: Windows portable betiklerinin paket/komut sozlesmesini Linux uzerinde statik olarak dogrular.
// Teknik: readFileSync ile bes dosya okunur; ilk iki satir, ortak kok cozumu, dosya yollari, PID/canlilik, sifre uretimi ve kisayol hedefi sabit belirteçlerle karsilastirilir. .bat dosyalari Windows'ta calistirildigi icin davranis testi yapilmaz.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WINDOWS_DIR = path.join(process.cwd(), "scripts", "portable", "windows");
const NAMES = ["BASLAT.bat", "DURDUR.bat", "NEREDEO.bat", "KURULUM.bat"];

function read(name: string): string {
  return readFileSync(path.join(WINDOWS_DIR, name), "utf8");
}

function firstLines(name: string): string[] {
  return read(name).split(/\r?\n/).slice(0, 2);
}

describe("Windows portable betikleri", () => {
  it("dort betigin ilk iki satiri Sade/Teknik notu tasir", () => {
    for (const name of NAMES) {
      const [sade, teknik] = firstLines(name);
      expect(sade.startsWith("REM Sade:")).toBe(true);
      expect(teknik.startsWith("REM Teknik:")).toBe(true);
    }
  });

  it("Windows betikleri paket kökünü, idle sunucusunu ve şifre dosyasını kullanır", () => {
    expect(read("BASLAT.bat")).toContain("runtime\\node\\node.exe");
    expect(read("BASLAT.bat")).toContain("app\\idle-server.js");
    expect(read("BASLAT.bat")).toContain("data\\admin-password.txt");
    expect(read("BASLAT.bat")).toContain('start "" http://localhost:');
    expect(read("DURDUR.bat")).toContain("taskkill /F /PID");
    expect(read("NEREDEO.bat")).toContain("BASLAT.bat");
    expect(read("NEREDEO.bat")).toContain("DURDUR.bat");
    expect(read("KURULUM.bat")).toContain("WScript.Shell");
    expect(read("KURULUM.bat")).toContain("NeredeO.lnk");
  });

  it("dort betik de ayni paket koku cozumunu kullanir", () => {
    for (const name of NAMES) {
      const src = read(name);
      expect(src).toContain('set "ROOT=%~dp0"');
      expect(src).toContain('if not exist "%ROOT%app" set "ROOT=%~dp0.."');
    }
  });

  it("BASLAT veri yollari, varsayilanlar ve guvenli ilk acilis sozlesmesini korur", () => {
    const src = read("BASLAT.bat");
    for (const token of [
      "prisma\\schema.prisma",
      "prisma\\migrations",
      "data\\db\\template.db",
      "data\\db\\app.db",
      "data\\run\\neredeo.pid",
      "data\\logs\\neredeo.log",
      "data\\uploads",
      "migrate deploy",
      "Start-Process",
      "-PassThru",
      "-WindowStyle Hidden",
      "Get-Random",
      "icacls",
      "ADMIN_PASSWORD",
      "NEREDEO_SECURE_COOKIES",
      "NEREDEO_OPEN_BROWSER",
    ]) {
      expect(src).toContain(token);
    }
    expect(src).toContain('set "PORT=3000"');
    expect(src).toContain('set "HOSTNAME=0.0.0.0"');
    expect(src).not.toContain("shutdown");
  });

  it("BASLAT paket DB ortamini migrate deploy'dan once ayarlar", () => {
    const src = read("BASLAT.bat");
    const dbUrl = 'set "DATABASE_URL=file:%CD:\\=/%/data/db/app.db"';
    const migrate = "migrate deploy --schema=";

    expect(src).toContain(dbUrl);
    expect(src).toContain('set "NODE_ENV=production"');
    expect(src).toContain('if defined BIND_HOST set "HOSTNAME=%BIND_HOST%"');
    expect(src).toContain('set "NEREDEO_DATA_DIR=%CD%\\data"');
    expect(src).toContain('set "NEREDEO_UPLOADS_DIR=%CD%\\data\\uploads"');

    const dbIndex = src.indexOf(dbUrl);
    const dataDirIndex = src.indexOf('set "NEREDEO_DATA_DIR=%CD%\\data"');
    const uploadsIndex = src.indexOf('set "NEREDEO_UPLOADS_DIR=%CD%\\data\\uploads"');
    const migrateIndex = src.indexOf(migrate);
    expect(migrateIndex).toBeGreaterThan(-1);
    expect(dbIndex).toBeLessThan(migrateIndex);
    expect(dataDirIndex).toBeLessThan(migrateIndex);
    expect(uploadsIndex).toBeLessThan(migrateIndex);
  });

  it("BASLAT idle sunucusunu bosluklu yollarda da bulabilmek icin goreli arguman kullanir", () => {
    const src = read("BASLAT.bat");
    expect(src).toContain("-ArgumentList 'idle-server.js'");
    expect(src).not.toContain("-ArgumentList '%CD%\\app\\idle-server.js'");
    expect(src).toContain("-WorkingDirectory '%CD%\\app'");
  });

  it("BASLAT PID'i komut ikamesi yerine gecici dosyadan okur", () => {
    const src = read("BASLAT.bat");
    expect(src).not.toMatch(/for \/f[^\r\n]*`powershell[^\r\n]*Start-Process/);
    expect(src).toContain('set "START_PID_FILE=data\\run\\neredeo-start.tmp"');
    expect(src).toContain("-Value ([string]$p.Id) -NoNewline");
    expect(src).toContain(
      'for /f "usebackq delims=" %%I in ("%START_PID_FILE%") do set "NEW_PID=%%I"',
    );
  });

  it("BASLAT sifre ureten PowerShell komutu gecerli dizinleme kullanir", () => {
    const src = read("BASLAT.bat");
    const passwordLine = src
      .split(/\r?\n/)
      .find((line) => line.includes("powershell -NoProfile -Command") && line.includes("Get-Random"));
    expect(passwordLine).toBeDefined();
    expect(passwordLine).toContain("$c[(Get-Random -Maximum $c.Length)]");
    expect(passwordLine).not.toContain("$c[Get-Random");

    // pwsh varsa komutu gercekten calistirip 16 karakterlik ciktiyi dogrula.
    const pwsh = process.env.PWSH_BIN;
    if (pwsh && existsSync(pwsh)) {
      const command = passwordLine!.match(/-Command "(.*)"`\)/)?.[1];
      expect(command).toBeDefined();
      const output = execFileSync(pwsh, ["-NoProfile", "-Command", command!], {
        encoding: "utf8",
      }).trim();
      expect(output).toMatch(/^[A-Za-z0-9]{16}$/);
    }
  });

  it("DURDUR PID'i tasklist ile dogrular, once nazik sonra zorla sonlandirir", () => {
    const src = read("DURDUR.bat");
    for (const token of [
      "data\\run\\neredeo.pid",
      "tasklist",
      "taskkill /PID",
      "timeout /t 1",
      "taskkill /F /PID",
      "for /L",
      "del ",
    ]) {
      expect(src).toContain(token);
    }
    expect(src).not.toContain("shutdown");
  });

  it("NEREDEO tek giris noktasi olarak canli PID'e gore acar/kapatir", () => {
    const src = read("NEREDEO.bat");
    expect(src).toContain("data\\run\\neredeo.pid");
    expect(src).toContain("tasklist");
    expect(src).toContain("call ");
    expect(src).toContain("DURDUR.bat");
    expect(src).toContain("BASLAT.bat");
    expect(src).not.toContain("shutdown");
  });

  it("KURULUM kullanicinin masaustune yonetici yetkisi olmadan kisayol kurar", () => {
    const src = read("KURULUM.bat");
    expect(src).toContain("New-Object -ComObject WScript.Shell");
    expect(src).toContain("CreateShortcut");
    expect(src).toContain("GetFolderPath('Desktop')");
    expect(src).toContain("NeredeO.lnk");
    expect(src).toContain("cmd.exe");
    expect(src).toContain('/c ""');
    expect(src).toContain("NEREDEO.bat");
    expect(src).not.toMatch(/RunAs|-Verbadmin|Start-Process/i);
  });

  it("betikler kod sayfasina bagimli olmayan CRLF/ASCII dosyalardir", () => {
    for (const name of NAMES) {
      const src = read(name);
      expect(src.charCodeAt(0)).not.toBe(0xfeff);
      expect(/[^\x00-\x7f]/.test(src)).toBe(false);
      expect(src.replace(/\r\n/g, "")).not.toContain("\n");
    }
  });
});
