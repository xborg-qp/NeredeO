// Sade: Kurulum kılavuzunun kullanıcıya verilen paketler için gerekli adımları içerdiğini doğrular.
// Teknik: KURULUM.md'yi okur; Windows/Linux başlatma, kısayol, ilk şifre, boşta kapanma ve veri klasörü belirteçlerini arar.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DOC_PATH = path.resolve(process.cwd(), "KURULUM.md");

describe("KURULUM.md", () => {
  it("kurulum dosyası tüm kritik adımları içerir", () => {
    const doc = readFileSync(DOC_PATH, "utf8");
    const tokens = [
      "KURULUM.bat",
      "BASLAT.sh",
      "NEREDEO.bat",
      "admin-password.txt",
      "NEREDEO_IDLE_MINUTES",
      "data/",
    ];
    for (const token of tokens) {
      expect(doc, `eksik belirteç: ${token}`).toContain(token);
    }
    expect(doc).toMatch(/^# .*Kurulum/m);
  });
});
