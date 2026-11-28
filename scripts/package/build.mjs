// Sade: NeredeO'yu hiçbir şey indirmeden çalıştırılabilen Linux/Windows paketlerine dönüştürür.
// Teknik: Node v22.16.0 arşivini SHA-256 ile doğrulayıp önbelleğe alır, Next standalone + Prisma motorlarını ve boş şemalı template.db'yi bir araya getirir, zip.py ile zip ve SHA256SUMS.txt üretir.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const NODE_VERSION = "v22.16.0";
export const NODE_SHA256 = {
  linux: "f4cb75bb036f0d0eddf6b79d9596df1aaab9ddccd6a20bf489be5abe9467e84e",
  windows: "21c2d9735c80b8f86dab19305aa6a9f6f59bbc808f68de3eef09d5832e3bfbbd",
};

const NODE_BASE_URL = "https://nodejs.org/dist";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const PLATFORMS = {
  linux: {
    rootScripts: {
      BASLAT: "scripts/portable/start.sh",
      DURDUR: "scripts/portable/stop.sh",
    },
    archive: "node-v22.16.0-linux-x64.tar.xz",
  },
  windows: {
    rootScripts: {
      BASLAT: "scripts/portable/windows/BASLAT.bat",
      DURDUR: "scripts/portable/windows/DURDUR.bat",
      NEREDEO: "scripts/portable/windows/NEREDEO.bat",
      KURULUM: "scripts/portable/windows/KURULUM.bat",
    },
    archive: "node-v22.16.0-win-x64.zip",
  },
};

const APP_SOURCES = [
  ".next/standalone",
  ".next/static",
  "public",
  "package.json",
  "scripts/package/idle-guard.js",
  "scripts/package/idle-server.js",
  "node_modules/.prisma/client",
  "node_modules/@prisma",
  "node_modules/prisma",
];
const PRISMA_SOURCES = ["prisma/schema.prisma", "prisma/migrations"];
const DATA_DIRS = ["data/db", "data/uploads", "data/logs", "data/run"];
const DATA_FILES = ["data/db/template.db"];

const EXTRACT_PY = `
import os, shutil, sys, tarfile, zipfile
src, dest, top = sys.argv[1], sys.argv[2], sys.argv[3]
prefix = top + "/"

def rel(name):
    name = name.replace("\\\\", "/")
    if name.startswith(prefix):
        name = name[len(prefix):]
    parts = [p for p in name.split("/") if p not in ("", ".")]
    if not parts or any(p == ".." for p in parts):
        return None
    return os.path.join(*parts)

if src.endswith(".zip"):
    with zipfile.ZipFile(src) as z:
        for info in z.infolist():
            parts = rel(info.filename)
            if parts is None:
                continue
            target = os.path.join(dest, parts)
            if info.is_dir():
                os.makedirs(target, exist_ok=True)
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with z.open(info) as reader, open(target, "wb") as writer:
                shutil.copyfileobj(reader, writer)
else:
    with tarfile.open(src, "r:xz") as tar:
        members = []
        for member in tar.getmembers():
            parts = rel(member.name)
            if parts is None:
                continue
            member.name = parts
            members.append(member)
        try:
            tar.extractall(dest, members=members, filter="data")
        except TypeError:
            tar.extractall(dest, members=members)

bindir = os.path.join(dest, "bin")
if os.path.isdir(bindir):
    for name in os.listdir(bindir):
        target = os.path.join(bindir, name)
        if os.path.isfile(target) and not os.access(target, os.X_OK):
            os.chmod(target, 0o755)
`;

const CHECK_DB_PY = `
import json, sqlite3, sys
db = sqlite3.connect(sys.argv[1])
tables = ["User", "Session", "Setting", "Area", "Item", "Device", "Consumable", "ChangeRequest"]
counts = {}
for table in tables:
    counts[table] = db.execute("SELECT COUNT(*) FROM \\"" + table + "\\"").fetchone()[0]
db.close()
print(json.dumps(counts))
`;

/** Saf dosya haritası: hiçbir dosya okumaz, yalnızca göreli yollar üretir. */
export function resolveLayout(repoRoot, platform) {
  if (!Object.prototype.hasOwnProperty.call(PLATFORMS, platform)) {
    throw new Error(`Geçersiz platform: ${platform}; linux veya windows kullanin`);
  }
  const spec = PLATFORMS[platform];
  return {
    root: repoRoot,
    platform,
    rootScripts: { ...spec.rootScripts },
    app: [...APP_SOURCES],
    prisma: [...PRISMA_SOURCES],
    runtime: "runtime/node",
    docs: ["KURULUM.md"],
    data: [...DATA_FILES, ...DATA_DIRS],
    node: {
      version: NODE_VERSION,
      archive: spec.archive,
      url: `${NODE_BASE_URL}/${NODE_VERSION}/${spec.archive}`,
      sha256: NODE_SHA256[platform],
      topDir: spec.archive.replace(/(?:\.tar\.xz|\.zip)$/, ""),
    },
  };
}

/** CLI seçeneklerini ayrıştırır; varsayılanlar dışında anahtar eklemez. */
export function parseArgs(argv) {
  const options = { platforms: ["linux", "windows"], out: "dist" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--skip-build") {
      options.skipBuild = true;
      continue;
    }
    if (arg === "--generate-only") {
      options.generateOnly = true;
      continue;
    }
    const [flag, inlineValue] = arg.split("=", 2);
    if (flag !== "--platform" && flag !== "--out") {
      throw new Error(`Bilinmeyen seçenek: ${arg}`);
    }
    const value = inlineValue ?? argv[++index];
    if (!value || value.startsWith("--")) {
      throw new Error(`${flag} için bir değer gerekli`);
    }
    if (flag === "--out") {
      options.out = value;
    } else if (value === "all") {
      options.platforms = ["linux", "windows"];
    } else if (value === "linux" || value === "windows") {
      options.platforms = [value];
    } else {
      throw new Error(`Geçersiz platform: ${value}; linux, windows veya all kullanin`);
    }
  }
  return options;
}

async function hashFile(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

/** Dosyanın SHA-256 özetini beklenen değerle (büyük/küçük harf duyarsız) karşılaştırır. */
export async function verifySha256(filePath, expected) {
  return (await hashFile(filePath)) === String(expected).toLowerCase();
}

function run(command, args, cwd, env = process.env) {
  console.log(`[BILGI] ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Komut başarısız oldu (${command}): ${result.status}`);
  }
}

function npmCommand() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

async function ensureNodeArchive(repoRoot, node) {
  const cacheDir = path.join(repoRoot, "scripts", "package", ".cache");
  mkdirSync(cacheDir, { recursive: true });
  const cached = path.join(cacheDir, node.archive);
  if (existsSync(cached) && (await verifySha256(cached, node.sha256))) {
    console.log(`[BILGI] Node önbellekten kullanılıyor: ${cached}`);
    return cached;
  }
  if (existsSync(cached)) {
    rmSync(cached, { force: true });
  }
  console.log(`[BILGI] Node indiriliyor: ${node.url}`);
  const response = await fetch(node.url);
  if (!response.ok) {
    throw new Error(`Node indirilemedi: ${response.status} ${node.url}`);
  }
  const partial = `${cached}.part`;
  writeFileSync(partial, Buffer.from(await response.arrayBuffer()));
  if (!(await verifySha256(partial, node.sha256))) {
    rmSync(partial, { force: true });
    throw new Error(`SHA-256 doğrulaması başarısız: ${node.archive}`);
  }
  renameSync(partial, cached);
  console.log(`[BILGI] SHA-256 doğrulandı: ${node.archive}`);
  return cached;
}

function generatePrismaClient(repoRoot) {
  const cacheDir = path.join(repoRoot, "scripts", "package", ".cache");
  mkdirSync(cacheDir, { recursive: true });
  const workDir = mkdtempSync(path.join(cacheDir, "prisma-schema-"));
  try {
    const original = readFileSync(path.join(repoRoot, "prisma", "schema.prisma"), "utf8");
    const clientOutput = path.join(repoRoot, "node_modules", ".prisma", "client");
    const normalized = original
      .replace(/binaryTargets = \[[^\]]*\]/, (line) => line.replace('"windows-x64"', '"windows"'))
      .replace(
        'provider      = "prisma-client-js"',
        `provider      = "prisma-client-js"\n  output        = ${JSON.stringify(clientOutput)}`,
      );
    if (!/binaryTargets = \[[^\]]*"windows"[^\]]*\]/.test(normalized)) {
      throw new Error("Prisma şemasındaki Windows motor hedefi dönüştürülemedi");
    }
    const schemaPath = path.join(workDir, "schema.prisma");
    writeFileSync(schemaPath, normalized, "utf8");
    run(
      process.execPath,
      [
        path.join(repoRoot, "node_modules", "prisma", "build", "index.js"),
        "generate",
        "--schema",
        schemaPath,
      ],
      repoRoot,
      { ...process.env, PRISMA_GENERATE_SKIP_AUTOINSTALL: "1" },
    );
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function extractNodeArchive(archive, destination, topDir) {
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(path.dirname(destination), { recursive: true });
  const result = spawnSync("python3", ["-c", EXTRACT_PY, archive, destination, topDir], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Node arşivi açılamadı: ${archive}`);
  }
}

export function copyInto(repoRoot, source, destination, filter, dereference = false) {
  const absoluteSource = path.join(repoRoot, source);
  if (!existsSync(absoluteSource)) {
    throw new Error(`Paketleme girdisi bulunamadı: ${absoluteSource}`);
  }
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(absoluteSource, destination, { recursive: true, filter, dereference });
}

/** Repo içindeki kaynağın paket içindeki yerini belirler. */
function appDestination(source, appDir) {
  if (source === ".next/standalone") return appDir;
  if (source === ".next/static") return path.join(appDir, ".next", "static");
  if (source === "public") return path.join(appDir, "public");
  if (source.startsWith("node_modules/")) return path.join(appDir, source);
  return path.join(appDir, path.basename(source));
}

/** Next standalone çıktısındaki gizli dosyaları ve önceki paket zip'lerini atar. */
export function standaloneFilter(sourcePath) {
  const normalized = String(sourcePath).replace(/\\/g, "/");
  const marker = "/.next/standalone/";
  const index = normalized.indexOf(marker);
  const relative = index >= 0 ? normalized.slice(index + marker.length) : normalized;
  return (
    !path.basename(sourcePath).startsWith(".env") &&
    relative !== "dist" &&
    !relative.startsWith("dist/")
  );
}

function buildTemplateDb(repoRoot) {
  const workDir = mkdtempSync(path.join(tmpdir(), "neredeo-template-"));
  try {
    cpSync(path.join(repoRoot, "prisma", "schema.prisma"), path.join(workDir, "schema.prisma"));
    cpSync(path.join(repoRoot, "prisma", "migrations"), path.join(workDir, "migrations"), {
      recursive: true,
    });
    const dbPath = path.join(workDir, "template.db");
    const env = { ...process.env, DATABASE_URL: `file:${dbPath}` };
    run(
      process.execPath,
      [
        path.join(repoRoot, "node_modules", "prisma", "build", "index.js"),
        "migrate",
        "deploy",
        "--schema",
        path.join(workDir, "schema.prisma"),
      ],
      workDir,
      env,
    );
    if (!existsSync(dbPath)) {
      throw new Error(`template.db oluşturulamadı: ${dbPath}`);
    }
    const check = spawnSync("python3", ["-c", CHECK_DB_PY, dbPath], { encoding: "utf8" });
    if (check.error) throw check.error;
    if (check.status !== 0) {
      throw new Error(`template.db doğrulanamadı: ${check.stderr || check.stdout}`);
    }
    const counts = JSON.parse(check.stdout.trim());
    const dirty = Object.entries(counts).filter(([, count]) => count !== 0);
    if (dirty.length > 0) {
      throw new Error(`template.db boş değil: ${JSON.stringify(Object.fromEntries(dirty))}`);
    }
    return readFileSync(dbPath);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function stagePackage(repoRoot, platform, stageDir, templateDb) {
  const layout = resolveLayout(repoRoot, platform);
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });

  extractNodeArchive(
    path.join(repoRoot, "scripts", "package", ".cache", layout.node.archive),
    path.join(stageDir, layout.runtime),
    layout.node.topDir,
  );

  const appDir = path.join(stageDir, "app");
  for (const source of layout.app) {
    copyInto(
      repoRoot,
      source,
      appDestination(source, appDir),
      source === ".next/standalone" ? standaloneFilter : undefined,
      source === ".next/standalone",
    );
  }
  for (const source of layout.prisma) {
    copyInto(repoRoot, source, path.join(stageDir, source));
  }
  for (const source of layout.docs) {
    copyInto(repoRoot, source, path.join(stageDir, source));
  }
  for (const [name, source] of Object.entries(layout.rootScripts)) {
    const fileName = layout.platform === "linux" ? `${name}.sh` : path.basename(source);
    copyInto(repoRoot, source, path.join(stageDir, fileName));
  }

  for (const dataDir of layout.data.filter((entry) => !entry.endsWith(".db"))) {
    const directory = path.join(stageDir, dataDir);
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, ".gitkeep"), "");
  }
  for (const dataFile of layout.data.filter((entry) => entry.endsWith(".db"))) {
    const destination = path.join(stageDir, dataFile);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, templateDb);
  }

  const required = [
    path.join(appDir, "server.js"),
    path.join(appDir, "idle-server.js"),
    path.join(appDir, "idle-guard.js"),
    path.join(appDir, "node_modules", "prisma", "build", "index.js"),
    path.join(stageDir, "prisma", "schema.prisma"),
    path.join(stageDir, "prisma", "migrations"),
    path.join(stageDir, "data", "db", "template.db"),
  ];
  for (const name of Object.keys(layout.rootScripts)) {
    const fileName = layout.platform === "linux" ? `${name}.sh` : path.basename(layout.rootScripts[name]);
    required.push(path.join(stageDir, fileName));
  }
  for (const file of required) {
    if (!existsSync(file)) {
      throw new Error(`Paket dosyası eksik: ${file}`);
    }
  }
  return layout;
}

function verifyPackagedNode(stageDir, layout) {
  const runtimeDir = path.join(stageDir, layout.runtime);
  if (layout.platform === "windows") {
    const exe = path.join(runtimeDir, "node.exe");
    const engine = path.join(
      stageDir,
      "app",
      "node_modules",
      ".prisma",
      "client",
      "query_engine-windows.dll.node",
    );
    if (!existsSync(exe) || !existsSync(engine)) {
      throw new Error("Windows paketinde node.exe veya Windows Prisma motoru eksik");
    }
    console.log("[BILGI] Windows paketi statik olarak doğrulandı (Linux'ta çalıştırılamaz).");
    return;
  }
  const binary = path.join(runtimeDir, "bin", "node");
  const result = spawnSync(binary, ["--version"], { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(`Paketlenmiş Node çalıştırılamadı: ${result.error || result.stderr}`);
  }
  if (result.stdout.trim() !== NODE_VERSION) {
    throw new Error(`Paketlenmiş Node sürümü beklenenden farklı: ${result.stdout.trim()}`);
  }
  console.log(`[BILGI] Paketlenmiş Node: ${result.stdout.trim()}`);
}

async function buildPlatform(repoRoot, outDir, platform, templateDb) {
  const stageDir = path.join(outDir, `.stage-${platform}`);
  await ensureNodeArchive(repoRoot, resolveLayout(repoRoot, platform).node);
  const layout = stagePackage(repoRoot, platform, stageDir, templateDb);
  verifyPackagedNode(stageDir, layout);
  const zipName = `neredeo-${platform}-x64.zip`;
  const zipPath = path.join(outDir, zipName);
  run("python3", [path.join(repoRoot, "scripts", "package", "zip.py"), stageDir, zipPath], repoRoot);
  rmSync(stageDir, { recursive: true, force: true });
  return zipName;
}

async function writeShaSums(outDir, zipNames) {
  const lines = [];
  for (const name of zipNames) {
    const file = path.join(outDir, name);
    if (!existsSync(file)) throw new Error(`Zip bulunamadı: ${file}`);
    lines.push(`${await hashFile(file)}  ${name}`);
  }
  writeFileSync(path.join(outDir, "SHA256SUMS.txt"), `${lines.join("\n")}\n`);
  console.log(`[BILGI] Özetler yazıldı: ${path.join(outDir, "SHA256SUMS.txt")}`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const repoRoot = REPO_ROOT;
  if (options.generateOnly) {
    generatePrismaClient(repoRoot);
    return;
  }
  if (!options.skipBuild) {
    run(npmCommand(), ["run", "build"], repoRoot);
  }
  generatePrismaClient(repoRoot);

  const generatedEngine = path.join(
    repoRoot,
    "node_modules",
    ".prisma",
    "client",
    "query_engine-windows.dll.node",
  );
  if (!existsSync(generatedEngine)) {
    throw new Error(`Windows Prisma motoru üretilmedi: ${generatedEngine}`);
  }
  console.log(`[BILGI] Motorlar hazır (${NODE_VERSION}).`);

  const outDir = path.resolve(repoRoot, options.out);
  mkdirSync(outDir, { recursive: true });
  const templateDb = buildTemplateDb(repoRoot);
  const zipNames = [];
  for (const platform of options.platforms) {
    zipNames.push(await buildPlatform(repoRoot, outDir, platform, templateDb));
  }
  await writeShaSums(outDir, zipNames);
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invoked === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[HATA] ${error?.stack || error}`);
    process.exitCode = 1;
  });
}
