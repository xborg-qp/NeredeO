// Sade: Çevrimdışı paketleyicinin sözleşmesini (sabit sürüm, dosya haritası, komut seçenekleri, motor) doğrular.
// Teknik: Vitest ile build.mjs'den saf dışa aktarımları okur, şemayı ve geçici bir dosyanın SHA-256'sını kontrol eder; ağ/indirme kullanmaz.
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  NODE_SHA256,
  NODE_VERSION,
  parseArgs,
  resolveLayout,
  verifySha256,
} from "./build.mjs";

const REPO_ROOT = process.cwd();
const TEMP_DIRS: string[] = [];

function tempFileWith(content: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "neredeo-sha-"));
  TEMP_DIRS.push(dir);
  const file = path.join(dir, "sample.txt");
  writeFileSync(file, content, "utf8");
  return file;
}

afterEach(() => {
  for (const dir of TEMP_DIRS.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("paketleme sozlesmesi", () => {
  it("Node sürümü ve SHA değerleri sabittir", () => {
    expect(NODE_VERSION).toBe("v22.16.0");
    expect(NODE_SHA256.linux).toBe(
      "f4cb75bb036f0d0eddf6b79d9596df1aaab9ddccd6a20bf489be5abe9467e84e",
    );
    expect(NODE_SHA256.windows).toBe(
      "21c2d9735c80b8f86dab19305aa6a9f6f59bbc808f68de3eef09d5832e3bfbbd",
    );
  });

  it("layout her platformda gerekli dosyaları eşler", () => {
    const layout = resolveLayout("/repo", "windows");
    expect(layout.rootScripts.BASLAT).toBe("scripts/portable/windows/BASLAT.bat");
    expect(layout.app).toContain("scripts/package/idle-server.js");
    expect(layout.prisma).toContain("prisma/migrations");
    expect(layout.runtime).toBe("runtime/node");
  });

  it("layout Linux betiklerini ve docs alanını taşır", () => {
    const layout = resolveLayout("/repo", "linux");
    expect(layout.rootScripts.BASLAT).toBe("scripts/portable/start.sh");
    expect(layout.rootScripts.DURDUR).toBe("scripts/portable/stop.sh");
    expect(layout.docs).toEqual([]);
    expect(layout.data).toContain("data/db/template.db");
  });

  it("parseArgs varsayılanları ve geçersiz platformu yönetir", () => {
    expect(parseArgs([])).toEqual({ platforms: ["linux", "windows"], out: "dist" });
    expect(parseArgs(["--platform", "all", "--out", "release"])).toEqual({
      platforms: ["linux", "windows"],
      out: "release",
    });
    expect(parseArgs(["--generate-only"])).toEqual({
      platforms: ["linux", "windows"],
      out: "dist",
      generateOnly: true,
    });
    expect(() => parseArgs(["--platform", "macos"])).toThrow(/platform/);
  });

  it("schema windows-x64 motorunu içerir", () => {
    const schema = readFileSync(path.join(REPO_ROOT, "prisma", "schema.prisma"), "utf8");
    expect(schema).toContain('"windows-x64"');
  });

  it("verifySha256 bilinen dosya için doğru ve yanlış özeti ayırt eder", async () => {
    const file = tempFileWith("neredeo");
    const expected = createHash("sha256").update("neredeo").digest("hex");
    expect(expected).toBe("fc63d7cc4396b57a89601da3c34fbf3317f7fbf97938c0c6d6d3cd1e10612877");
    expect(await verifySha256(file, expected)).toBe(true);
    expect(await verifySha256(file, "0".repeat(64))).toBe(false);
  });
});
