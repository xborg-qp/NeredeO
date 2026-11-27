// Sade: Envanteri alan adlarına göre ayrılmış sayfalar ve gömülü görsellerle Excel dosyasına çevirir.
// Teknik: Prisma'dan eşya/cihaz/sarf okunur, alan adına göre gruplanır; ExcelJS başlık bandı, 5. satırda sütun başlıkları ve 48px hücre içi görseller üretir.
import { promises as fs } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { resolveUploadFilePath } from "@/lib/upload";

export type ExportKind = "all" | "items" | "devices" | "consumables";

const EXPORT_KINDS: readonly ExportKind[] = ["all", "items", "devices", "consumables"];

export function isExportKind(value: string | null | undefined): value is ExportKind {
  return typeof value === "string" && (EXPORT_KINDS as readonly string[]).includes(value);
}

const HEADERS = ["ID", "Ad", "Tür", "Marka/Model", "Alan", "Durum", "Stok", "Ekleyen", "Görsel", "Oluşturulma"];
const COLUMN_WIDTHS = [10, 28, 14, 22, 24, 18, 10, 20, 14, 20];
const NAVY = "FF17324F";
const TEAL = "FF087E8B";
const LIGHT_BLUE = "FFEAF3F6";
const UNKNOWN_AREA = "Alan Belirtilmemiş";

type ExportRow = {
  id: number;
  name: string;
  type: "Eşya" | "Cihaz" | "Sarf";
  brandModel: string;
  areaName: string;
  status: string;
  stock: string;
  contributor: string;
  imagePath: string | null;
  createdAt: Date;
};

function joinParts(...parts: Array<string | null | undefined>): string {
  const values = parts.map((part) => part?.trim()).filter((part): part is string => Boolean(part));
  return values.length > 0 ? values.join(" / ") : "-";
}

function formatDate(value: Date): string {
  return value.toLocaleDateString("tr-TR");
}

async function loadRows(kind: ExportKind, client: PrismaClient): Promise<ExportRow[]> {
  const rows: ExportRow[] = [];

  if (kind === "all" || kind === "items") {
    const items = await client.item.findMany({
      include: { area: true, createdBy: true },
      orderBy: { id: "asc" },
    });
    rows.push(
      ...items.map((item) => ({
        id: item.id,
        name: item.name,
        type: "Eşya" as const,
        brandModel: item.category ?? "-",
        areaName: item.area?.name ?? UNKNOWN_AREA,
        status: item.status,
        stock: String(item.quantityAvailable),
        contributor: item.createdBy?.displayName ?? "-",
        imagePath: item.imagePath,
        createdAt: item.createdAt,
      }))
    );
  }

  if (kind === "all" || kind === "devices") {
    const devices = await client.device.findMany({
      include: { area: true, createdBy: true },
      orderBy: { id: "asc" },
    });
    rows.push(
      ...devices.map((device) => ({
        id: device.id,
        name: device.name,
        type: "Cihaz" as const,
        brandModel: joinParts(device.brand, device.model),
        areaName: device.area?.name ?? UNKNOWN_AREA,
        status: device.operationalStatus,
        stock: "-",
        contributor: device.createdBy?.displayName ?? "-",
        imagePath: device.imagePath,
        createdAt: device.createdAt,
      }))
    );
  }

  if (kind === "all" || kind === "consumables") {
    const consumables = await client.consumable.findMany({
      include: {
        createdBy: true,
        devices: { include: { device: { include: { area: true } } } },
      },
      orderBy: { id: "asc" },
    });
    rows.push(
      ...consumables.map((consumable) => {
        const linkedArea = consumable.devices.find((link) => link.device.area?.name)?.device.area?.name;
        return {
          id: consumable.id,
          name: consumable.name,
          type: "Sarf" as const,
          brandModel: joinParts(consumable.brand, consumable.model),
          areaName: linkedArea ?? UNKNOWN_AREA,
          status: consumable.consumableType,
          stock: `${consumable.stockQty} ${consumable.unit}`.trim(),
          contributor: consumable.createdBy?.displayName ?? "-",
          imagePath: consumable.imagePath,
          createdAt: consumable.createdAt,
        };
      })
    );
  }

  return rows.sort(
    (a, b) => a.areaName.localeCompare(b.areaName, "tr") || a.name.localeCompare(b.name, "tr", { numeric: true })
  );
}

function safeSheetName(name: string, used: Set<string>): string {
  const base = name.replace(/[\\/?*\[\]:]/g, "").trim().slice(0, 31) || "Envanter";
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    const tail = ` (${suffix++})`;
    candidate = `${base.slice(0, 31 - tail.length)}${tail}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function styleSheet(sheet: ExcelJS.Worksheet, areaName: string, rowCount: number): void {
  sheet.mergeCells(`A1:J2`);
  const title = sheet.getCell("A1");
  title.value = "NEREDEO ENVANTER RAPORU";
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  title.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 17 };
  title.alignment = { vertical: "middle", horizontal: "left" };
  sheet.getRow(1).height = 26;
  sheet.getRow(2).height = 14;

  sheet.mergeCells("A3:J3");
  const subtitle = sheet.getCell("A3");
  subtitle.value = `${areaName} · ${formatDate(new Date())}`;
  subtitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_BLUE } };
  subtitle.font = { bold: true, color: { argb: NAVY }, size: 11 };

  const headerRow = sheet.getRow(5);
  headerRow.values = HEADERS;
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  COLUMN_WIDTHS.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });
  sheet.views = [{ state: "frozen", ySplit: 5, topLeftCell: "A6", activeCell: "A6" }];
  sheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: Math.max(5, 5 + rowCount), column: HEADERS.length } };
}

async function embedImage(workbook: ExcelJS.Workbook, sheet: ExcelJS.Worksheet, imagePath: string | null, excelRow: number) {
  const filePath = typeof imagePath === "string" ? resolveUploadFilePath(imagePath) : null;
  if (!filePath) return;

  try {
    const buffer = await fs.readFile(filePath);
    const rawExtension = path.extname(filePath).slice(1).toLowerCase();
    const extension = (rawExtension === "jpg" ? "jpeg" : rawExtension) as "png" | "jpeg" | "gif";
    if (!["png", "jpeg", "gif"].includes(extension)) return;

    const imageId = workbook.addImage({ buffer: buffer as unknown as ExcelJS.Buffer, extension });
    sheet.addImage(imageId, {
      tl: { col: 8, row: excelRow - 1 },
      ext: { width: 48, height: 48 },
      editAs: "oneCell",
    });
    sheet.getRow(excelRow).height = 40;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "EACCES") throw error;
  }
}

/** Verilen kapsamı alan bazlı sayfalara bölen, görselleri hücre içine gömen XLSX buffer'ı üretir. */
export async function buildInventoryXlsx(kind: ExportKind, client: PrismaClient = prisma): Promise<Buffer<ArrayBufferLike>> {
  const rows = await loadRows(kind, client);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "NeredeO";
  workbook.created = new Date();

  const groups = new Map<string, ExportRow[]>();
  for (const row of rows) {
    const existing = groups.get(row.areaName);
    if (existing) existing.push(row);
    else groups.set(row.areaName, [row]);
  }
  if (groups.size === 0) groups.set("Envanter", []);

  const usedNames = new Set<string>();
  const entries = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, "tr"));
  const tealUsed = new Set<string>();

  for (const [areaName, areaRows] of entries) {
    const sheet = workbook.addWorksheet(safeSheetName(areaName, usedNames), {
      properties: { defaultRowHeight: 18 },
    });
    styleSheet(sheet, areaName, areaRows.length);

    let excelRow = 6;
    for (const row of areaRows) {
      if (excelRow % 2 === 0) {
        sheet.getRow(excelRow).fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_BLUE } };
      }
      sheet.getRow(excelRow).values = [
        row.id,
        row.name,
        row.type,
        row.brandModel,
        row.areaName,
        row.status,
        row.stock,
        row.contributor,
        "",
        formatDate(row.createdAt),
      ];
      await embedImage(workbook, sheet, row.imagePath, excelRow);
      excelRow += 1;
    }

    // Teal vurgu yalnızca alt başlıkta kullanılır; sayfa başına bir kez uygulanır.
    if (!tealUsed.has(sheet.name)) {
      sheet.getCell("A3").border = { bottom: { style: "medium", color: { argb: TEAL } } };
      tealUsed.add(sheet.name);
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
