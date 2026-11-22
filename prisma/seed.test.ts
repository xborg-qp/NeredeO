// Sade: Başlangıç verisi üretecini doğrular.
// Teknik: createTestDb ile izole veritabanında seed çalıştırılır; idempotentlik, kullanıcılar ve örnek kayıtlar kontrol edilir.
import { execFileSync } from "child_process";
import { mkdtempSync, rmSync } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const root = process.cwd();
const DEFAULT_STATUS_KEYS = ["arizali", "bakimda", "calisiyor", "kayip"];

let tempDir: string;
let databaseUrl: string;
let prisma: PrismaClient;

function command(file: string, args: string[], extraEnv: Record<string, string> = {}) {
  execFileSync(file, args, {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl, ...extraEnv },
    stdio: "pipe",
  });
}

function runSeed(...args: string[]) {
  command(process.execPath, ["prisma/seed.js", ...args]);
}

async function count(table: "Status" | "Area" | "Item" | "Device" | "DeviceIssue" | "Consumable" | "DeviceSupportedMaterial" | "DeviceConsumable" | "Setting") {
  const rows = await prisma.$queryRawUnsafe<Array<{ c: bigint }>>(`SELECT COUNT(*) AS c FROM "${table}"`);
  return Number(rows[0].c);
}

async function ids(table: "Device" | "Consumable" | "DeviceIssue") {
  const rows = await prisma.$queryRawUnsafe<Array<{ id: number }>>(`SELECT id FROM "${table}" ORDER BY id`);
  return rows.map((row) => row.id);
}

beforeAll(() => {
  tempDir = mkdtempSync(path.join(os.tmpdir(), "neredeo-seed-"));
  databaseUrl = `file:${path.join(tempDir, "seed.db")}`;
  command("npx", ["prisma", "migrate", "deploy", "--schema", "prisma/schema.prisma"]);
  prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
});

afterAll(async () => {
  await prisma?.$disconnect();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("varsayılan seed", () => {
  it("iki kez çalıştırıldığında yalnızca 4 Status bırakır, Setting'e dokunmaz", async () => {
    await prisma.setting.create({ data: { key: "admin_password", value: "mevcut-hash" } });

    runSeed();
    runSeed();

    const statuses = await prisma.status.findMany({ select: { key: true }, orderBy: { key: "asc" } });
    expect(statuses.map((row) => row.key)).toEqual(DEFAULT_STATUS_KEYS);
    expect(await count("Area")).toBe(0);
    expect(await count("Device")).toBe(0);
    expect(await count("Consumable")).toBe(0);
    expect(await count("Item")).toBe(0);
    expect(await prisma.setting.findUnique({ where: { key: "admin_password" } })).toMatchObject({
      value: "mevcut-hash",
    });
    expect(await count("Setting")).toBe(1);
  });
});

describe("--demo seed", () => {
  it("örnek cihazları, sarfları ve bağlantıları iki kez çalıştırıldığında tekilleştirir", async () => {
    runSeed("--demo");
    const first = {
      areas: await count("Area"),
      devices: await count("Device"),
      consumables: await count("Consumable"),
      materials: await count("DeviceSupportedMaterial"),
      links: await count("DeviceConsumable"),
      issues: await count("DeviceIssue"),
      deviceIds: await ids("Device"),
      consumableIds: await ids("Consumable"),
    };

    runSeed("--demo");
    const second = {
      areas: await count("Area"),
      devices: await count("Device"),
      consumables: await count("Consumable"),
      materials: await count("DeviceSupportedMaterial"),
      links: await count("DeviceConsumable"),
      issues: await count("DeviceIssue"),
      deviceIds: await ids("Device"),
      consumableIds: await ids("Consumable"),
    };

    expect(second).toEqual(first);
    expect(first.areas).toBe(10);
    expect(first.devices).toBe(3);
    expect(first.consumables).toBe(5);
    expect(first.materials).toBe(3);
    expect(first.links).toBe(1);
    expect(first.issues).toBe(1);
    expect(await count("Status")).toBe(4);
  });

  it("FDM cihazı PLA/PETG destekler, ABS filamentinin materialTag'i ABS'tir", async () => {
    const fdm = await prisma.device.findFirstOrThrow({
      where: { name: "3D Yazıcı - FDM" },
      include: { supportedMaterials: true },
    });
    expect(fdm.deviceType).toBe("PRINTER_3D_FDM");
    expect(fdm.supportedMaterials.map((row) => row.materialTag).sort()).toEqual(["PETG", "PLA"]);

    const abs = await prisma.consumable.findFirstOrThrow({ where: { name: "ABS Filament" } });
    expect(abs.materialTag).toBe("ABS");
    expect(abs.unit).toBe("RULO");

    const solder = await prisma.consumable.findFirstOrThrow({ where: { name: "Lehim Teli" } });
    expect(solder.unit).toBe("METRE");
    expect(solder.materialTag).toBeNull();
  });

  it("Toner doğrudan lazer yazıcıya bağlıdır", async () => {
    const toner = await prisma.consumable.findFirstOrThrow({ where: { name: "Toner" } });
    const links = await prisma.deviceConsumable.findMany({ where: { consumableId: toner.id }, include: { device: true } });
    expect(links).toHaveLength(1);
    expect(links[0].device.deviceType).toBe("PRINTER_2D");
  });
});
