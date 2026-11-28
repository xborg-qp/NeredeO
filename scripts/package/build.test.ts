// Sade: Çevrimdışı paketleyicinin sözleşmesini (sabit sürüm, dosya haritası, komut seçenekleri, motor) doğrular.
// Teknik: Vitest ile build.mjs'den saf dışa aktarımları okur, şemayı ve geçici bir dosyanın SHA-256'sını kontrol eder; ağ/indirme kullanmaz.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  NODE_SHA256,
  NODE_VERSION,
  copyInto,
  parseArgs,
  standaloneFilter,
  resolveLayout,
  verifySha256,
} from "./build.mjs";

const REPO_ROOT = process.cwd();
const TEMP_DIRS: string[] = [];

const ZIP_MODES_PY = `
import sys, zipfile
expected = {"BASLAT.sh": 0o755, "runtime/node/bin/node": 0o755, "normal.txt": 0o644}
with zipfile.ZipFile(sys.argv[1]) as archive:
    for name, mode in expected.items():
        actual = archive.getinfo(name).external_attr >> 16
        print(name, oct(actual))
        if actual != mode:
            raise SystemExit(f"{name}: beklenen {oct(mode)}, bulunan {oct(actual)}")
`;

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
    expect(layout.docs).toEqual(["KURULUM.md"]);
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

  it("zip.py çalıştırma bitini korur ve başlatma betiklerini 0o755 tutar", () => {
    const sourceDir = mkdtempSync(path.join(tmpdir(), "neredeo-zip-"));
    const outDir = mkdtempSync(path.join(tmpdir(), "neredeo-zip-out-"));
    TEMP_DIRS.push(sourceDir, outDir);
    mkdirSync(path.join(sourceDir, "runtime", "node", "bin"), { recursive: true });

    const launcher = path.join(sourceDir, "BASLAT.sh");
    const nodeBinary = path.join(sourceDir, "runtime", "node", "bin", "node");
    const normalFile = path.join(sourceDir, "normal.txt");
    writeFileSync(launcher, "#!/bin/sh\n", "utf8");
    writeFileSync(nodeBinary, "node-stub", "utf8");
    writeFileSync(normalFile, "plain", "utf8");
    chmodSync(launcher, 0o644); // paketlenirken çalıştırma bitini kaybetmiş betik
    chmodSync(nodeBinary, 0o755);
    chmodSync(normalFile, 0o644);

    const zipPath = path.join(outDir, "package.zip");
    const zipResult = spawnSync(
      "python3",
      [path.join(REPO_ROOT, "scripts", "package", "zip.py"), sourceDir, zipPath],
      { encoding: "utf8" },
    );
    expect(zipResult.status, zipResult.stderr).toBe(0);

    const check = spawnSync("python3", ["-c", ZIP_MODES_PY, zipPath], {
      encoding: "utf8",
    });
    expect(check.status, `${check.stdout}\n${check.stderr}`).toBe(0);
    expect(check.stdout).toContain("BASLAT.sh 0o755");
    expect(check.stdout).toContain("runtime/node/bin/node 0o755");
    expect(check.stdout).toContain("normal.txt 0o644");
  });

  it("standalone filtresi eski paket zip'lerini ve .env dosyasını dışlar", () => {
    const base = "/repo/.next/standalone";
    expect(standaloneFilter(`${base}/server.js`)).toBe(true);
    expect(standaloneFilter(`${base}/node_modules/next/dist/server.js`)).toBe(true);
    expect(standaloneFilter(`${base}/.env`)).toBe(false);
    expect(standaloneFilter(`${base}/.env.local`)).toBe(false);
    expect(standaloneFilter(`${base}/dist`)).toBe(false);
    expect(standaloneFilter(`${base}/dist/neredeo-linux-x64.zip`)).toBe(false);
  });

  it("standalone kopyası Next alias sembolik dizinlerini gerçek dosyaya çevirir", () => {
    const repoDir = mkdtempSync(path.join(tmpdir(), "neredeo-copy-repo-"));
    const outDir = mkdtempSync(path.join(tmpdir(), "neredeo-copy-out-"));
    TEMP_DIRS.push(repoDir, outDir);
    const source = path.join(repoDir, "standalone");
    mkdirSync(path.join(source, ".next", "node_modules", "@prisma"), { recursive: true });
    mkdirSync(path.join(source, "node_modules", "@prisma", "client"), { recursive: true });
    writeFileSync(
      path.join(source, "node_modules", "@prisma", "client", "default.js"),
      "module.exports = {};",
      "utf8",
    );
    symlinkSync(
      path.join(source, "node_modules", "@prisma", "client"),
      path.join(source, ".next", "node_modules", "@prisma", "client-alias"),
    );

    const destination = path.join(outDir, "app");
    copyInto(repoDir, "standalone", destination, undefined, true);

    const aliased = path.join(destination, ".next", "node_modules", "@prisma", "client-alias");
    expect(existsSync(aliased)).toBe(true);
    expect(readFileSync(path.join(aliased, "default.js"), "utf8")).toBe("module.exports = {};");
  });

  it("zip.py sembolik dizinleri takip edip pakete dahil eder", () => {
    const sourceDir = mkdtempSync(path.join(tmpdir(), "neredeo-zip-link-"));
    const outDir = mkdtempSync(path.join(tmpdir(), "neredeo-zip-link-out-"));
    TEMP_DIRS.push(sourceDir, outDir);
    mkdirSync(path.join(sourceDir, "real"), { recursive: true });
    mkdirSync(path.join(sourceDir, "links"), { recursive: true });
    writeFileSync(path.join(sourceDir, "real", "module.js"), "module", "utf8");
    symlinkSync(path.join(sourceDir, "real"), path.join(sourceDir, "links", "alias"));

    const zipPath = path.join(outDir, "package.zip");
    const zipResult = spawnSync(
      "python3",
      [path.join(REPO_ROOT, "scripts", "package", "zip.py"), sourceDir, zipPath],
      { encoding: "utf8" },
    );
    expect(zipResult.status, zipResult.stderr).toBe(0);

    const check = spawnSync(
      "python3",
      [
        "-c",
        "import sys, zipfile; names = zipfile.ZipFile(sys.argv[1]).namelist(); " +
          "print(*names, sep='\\n'); sys.exit(0 if 'links/alias/module.js' in names else 1)",
        zipPath,
      ],
      { encoding: "utf8" },
    );
    expect(check.status, `${check.stdout}\n${check.stderr}`).toBe(0);
    expect(check.stdout).toContain("links/alias/module.js");
  });
});
