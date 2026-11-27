// Sade: Alan bazlı Excel dışa aktarmanın sayfa yapısını, güvenli görsel yolunu ve boş durumu doğrular.
// Teknik: Gerçek SQLite ve geçici upload klasörü kullanılır; üretilen XLSX ExcelJS ile geri okunur.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import os from "os";
import path from "path";
import { createTestDb, type TestDb } from "@/test/testDb";
import { buildInventoryXlsx, isExportKind } from "./export.service";

// 1×1 şeffaf PNG — ExcelJS baytları doğrudan gömer, ayrıca ayrıştırılabilir olması iyidir.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
  "base64"
);

let db: TestDb;
let uploadsDir: string;
let previousUploadsDir: string | undefined;

async function readWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  return workbook;
}

function writeImage(fileName: string): string {
  writeFileSync(path.join(uploadsDir, fileName), PNG);
  return `/uploads/${fileName}`;
}

beforeAll(async () => {
  db = createTestDb();
  uploadsDir = mkdtempSync(path.join(os.tmpdir(), "neredeo-export-test-"));
  previousUploadsDir = process.env.NEREDEO_UPLOADS_DIR;
  process.env.NEREDEO_UPLOADS_DIR = uploadsDir;
  writeImage("safe.png");
});

afterAll(async () => {
  await db.close();
  if (previousUploadsDir === undefined) delete process.env.NEREDEO_UPLOADS_DIR;
  else process.env.NEREDEO_UPLOADS_DIR = previousUploadsDir;
  rmSync(uploadsDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.client.deviceConsumable.deleteMany();
  await db.client.deviceSupportedMaterial.deleteMany();
  await db.client.deviceIssue.deleteMany();
  await db.client.consumable.deleteMany();
  await db.client.device.deleteMany();
  await db.client.item.deleteMany();
  await db.client.area.deleteMany();
});

describe("isExportKind", () => {
  it("dört geçerli kapsamı kabul eder, diğerlerini reddeder", () => {
    for (const kind of ["all", "items", "devices", "consumables"]) expect(isExportKind(kind)).toBe(true);
    expect(isExportKind("bad")).toBe(false);
    expect(isExportKind(null)).toBe(false);
    expect(isExportKind(undefined)).toBe(false);
  });
});

describe("buildInventoryXlsx", () => {
  it("Tümü: her alan sayfasında o alana ait eşya/cihaz/sarf ve gömülü görsel olur", async () => {
    const robotik = await db.client.area.create({ data: { name: "Robotik Atölye" } });
    const kimya = await db.client.area.create({ data: { name: "Kimya Atölye" } });
    await db.client.item.create({
      data: { name: "Robot Kolu", areaId: robotik.id, imagePath: writeImage("robot.png"), quantityAvailable: 3 },
    });
    await db.client.item.create({ data: { name: "Cam Beherglass", areaId: kimya.id, quantityAvailable: 5 } });
    const device = await db.client.device.create({ data: { name: "3B Yazıcı", areaId: robotik.id, brand: "Creality" } });
    await db.client.consumable.create({
      data: { name: "Filament", consumableType: "Filament", stockQty: 7, devices: { create: [{ deviceId: device.id }] } },
    });

    const workbook = await readWorkbook(await buildInventoryXlsx("all", db.client));

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Kimya Atölye", "Robotik Atölye"]);
    for (const sheet of workbook.worksheets) {
      expect(sheet.getRow(5).getCell(2).value).toBe("Ad");
      expect(sheet.getRow(5).getCell(3).value).toBe("Tür");
    }
    const robotikSheet = workbook.getWorksheet("Robotik Atölye")!;
    const rows = robotikSheet.getRows(6, robotikSheet.rowCount - 5)!.map((row) => ({
      name: String(row.getCell(2).value ?? ""),
      type: String(row.getCell(3).value ?? ""),
    }));
    expect(rows).toEqual([
      { name: "3B Yazıcı", type: "Cihaz" },
      { name: "Filament", type: "Sarf" },
      { name: "Robot Kolu", type: "Eşya" },
    ]);
    expect(robotikSheet.getImages()).toHaveLength(1);
  });

  it("güvenli olmayan veya var olmayan görsel yolu hata vermez ve boş hücre bırakır", async () => {
    const area = await db.client.area.create({ data: { name: "Görsel Alan" } });
    await db.client.item.create({ data: { name: "Kaçak Yol", areaId: area.id, imagePath: "/uploads/../secret.png" } });
    await db.client.item.create({ data: { name: "Yok Dosya", areaId: area.id, imagePath: "/uploads/yok.png" } });

    const workbook = await readWorkbook(await buildInventoryXlsx("items", db.client));
    const sheet = workbook.getWorksheet("Görsel Alan")!;

    expect(sheet.getImages()).toHaveLength(0);
    expect(sheet.rowCount).toBe(7);
  });

  it("klasör, uzun dosya adı veya okunamayan görsel yolu tüm indirmeyi bozmaz", async () => {
    const area = await db.client.area.create({ data: { name: "Bozuk Görsel" } });
    mkdirSync(path.join(uploadsDir, "klasor.png"));
    await db.client.item.create({ data: { name: "Klasör Yolu", areaId: area.id, imagePath: "/uploads/." } });
    await db.client.item.create({ data: { name: "Klasör Adı", areaId: area.id, imagePath: "/uploads/klasor.png" } });
    await db.client.item.create({
      data: { name: "Uzun Ad", areaId: area.id, imagePath: `/uploads/${"x".repeat(300)}.png` },
    });

    const workbook = await readWorkbook(await buildInventoryXlsx("items", db.client));
    const sheet = workbook.getWorksheet("Bozuk Görsel")!;

    expect(sheet.getImages()).toHaveLength(0);
    expect(sheet.rowCount).toBe(8);
  });

  it("sarf malzemesi alanı ilişkili ilk cihazın alanından gelir", async () => {
    const area = await db.client.area.create({ data: { name: "Donanım" } });
    const first = await db.client.device.create({ data: { name: "Alansız Cihaz" } });
    const second = await db.client.device.create({ data: { name: "Donanım Cihazı", areaId: area.id } });
    await db.client.consumable.create({
      data: {
        name: "İlk Bağlı Sarf",
        consumableType: "Sarf",
        devices: { create: [{ deviceId: first.id }, { deviceId: second.id }] },
      },
    });

    const workbook = await readWorkbook(await buildInventoryXlsx("consumables", db.client));

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Alan Belirtilmemiş"]);
    expect(workbook.getWorksheet("Alan Belirtilmemiş")!.getRow(6).getCell(2).value).toBe("İlk Bağlı Sarf");
  });

  it("sarf malzemesi alanı ilişkili cihazdan gelir, ilişki yoksa Alan Belirtilmemiş olur", async () => {
    const area = await db.client.area.create({ data: { name: "Donanım" } });
    const device = await db.client.device.create({ data: { name: "Lazer", areaId: area.id } });
    await db.client.consumable.create({
      data: { name: "Bağlı Sarf", consumableType: "Sarf", devices: { create: [{ deviceId: device.id }] } },
    });
    await db.client.consumable.create({ data: { name: "Bağımsız Sarf", consumableType: "Sarf" } });

    const workbook = await readWorkbook(await buildInventoryXlsx("consumables", db.client));

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Alan Belirtilmemiş", "Donanım"]);
    expect(workbook.getWorksheet("Donanım")!.getRow(6).getCell(2).value).toBe("Bağlı Sarf");
    expect(workbook.getWorksheet("Alan Belirtilmemiş")!.getRow(6).getCell(2).value).toBe("Bağımsız Sarf");
  });

  it("boş envanterde tek Envanter sayfası ve geçerli XLSX üretir", async () => {
    const buffer = await buildInventoryXlsx("all", db.client);

    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    const workbook = await readWorkbook(buffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Envanter"]);
    expect(workbook.getWorksheet("Envanter")!.getRow(5).getCell(2).value).toBe("Ad");
  });

  it("tür seçiminde yalnızca o türün kayıtları, yine alan sayfalarında yazılır", async () => {
    const area = await db.client.area.create({ data: { name: "Elektronik" } });
    await db.client.item.create({ data: { name: "Multimetre", areaId: area.id } });
    await db.client.device.create({ data: { name: "Osiloskop", areaId: area.id } });

    const workbook = await readWorkbook(await buildInventoryXlsx("devices", db.client));
    const sheet = workbook.getWorksheet("Elektronik")!;

    expect(workbook.worksheets).toHaveLength(1);
    expect(sheet.getRow(6).getCell(2).value).toBe("Osiloskop");
    expect(sheet.rowCount).toBe(6);
  });

  it("uzun ve yasak karakterli alan adını Excel sınırlarına uyarlar", async () => {
    const longName = "Çok Uzun Atölye Adı İle Excel Sayfa Başlığı Sınırı Aşan Bir Alan";
    await db.client.area.create({ data: { name: longName } });
    await db.client.item.create({
      data: { name: "Kayıt", areaId: (await db.client.area.findFirstOrThrow({ where: { name: longName } })).id },
    });

    const workbook = await readWorkbook(await buildInventoryXlsx("items", db.client));
    const name = workbook.worksheets[0].name;

    expect(name.length).toBeLessThanOrEqual(31);
    expect(name).not.toMatch(/[\\/?*\[\]:]/);
  });
});
