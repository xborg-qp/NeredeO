// Sade: Tür/etiket sabitlerinin tek kaynak olmasını korur.
// Teknik: Set anahtarlarıyla label mapleri eşleşir; birleşik cihaz tipi sayısı, kısa etiketler ve 3D yazıcı filtresi doğrulanır.
import { describe, expect, it } from "vitest";
import {
  CONSUMABLE_TYPES,
  CONSUMABLE_TYPE_LABELS_FULL,
  CONSUMABLE_UNITS,
  CONSUMABLE_UNIT_LABELS,
  DEVICE_ISSUE_STATUSES,
  DEVICE_TYPE_FILTERS,
  DEVICE_TYPE_FILTER_LABELS,
  DEVICE_TYPES,
  DEVICE_TYPE_LABELS_FULL,
  DEVICE_TYPE_LABELS_SHORT,
  MATERIAL_TAGS,
  OPERATIONAL_STATUSES,
  PRINTER_KINDS,
  PRINTER_KIND_LABELS,
  PRINTER_KIND_LABELS_SHORT,
  ROLE_LABELS,
  ROLE_TONES,
  getLabel,
  getRoleLabel,
} from "./domain";

type LabelMap = Record<string, string>;

function expectSetEqualsMapKeys(set: Set<string>, map: LabelMap) {
  expect([...set].sort()).toEqual(Object.keys(map).sort());
}

describe("domain tek kaynak", () => {
  it("mevcut export'lar değişmeden kullanılabilir", () => {
    expect(getLabel(PRINTER_KIND_LABELS, "3D_FDM")).toBe("3D FDM Yazıcı");
    expect(getLabel(PRINTER_KIND_LABELS_SHORT, "3D_RESIN")).toBe("3D Reçine");
  });

  it("her yeni Set, kendi label map'inin anahtarlarına eşit", () => {
    expectSetEqualsMapKeys(DEVICE_TYPES, DEVICE_TYPE_LABELS_FULL);
    expectSetEqualsMapKeys(DEVICE_TYPES, DEVICE_TYPE_LABELS_SHORT);
    expectSetEqualsMapKeys(CONSUMABLE_TYPES, CONSUMABLE_TYPE_LABELS_FULL);
    expectSetEqualsMapKeys(CONSUMABLE_UNITS, CONSUMABLE_UNIT_LABELS);
    expectSetEqualsMapKeys(PRINTER_KINDS, PRINTER_KIND_LABELS);
    expectSetEqualsMapKeys(PRINTER_KINDS, PRINTER_KIND_LABELS_SHORT);
    expectSetEqualsMapKeys(DEVICE_ISSUE_STATUSES, {
      OPEN: "Açık",
      IN_PROGRESS: "İşlemde",
      RESOLVED: "Çözüldü",
    });
    expectSetEqualsMapKeys(OPERATIONAL_STATUSES, {
      ACTIVE: "Aktif / Kullanımda",
      PASSIVE: "Pasif / Kullanılmıyor",
    });
  });

  it("birleşik cihaz tipleri 7 değer içerir", () => {
    expect([...DEVICE_TYPES].sort()).toEqual(
      [
        "PRINTER_3D_FDM",
        "PRINTER_3D_RESIN",
        "PRINTER_2D",
        "COMPUTER",
        "SMART_BOARD",
        "CONSOLE",
        "OTHER",
      ].sort()
    );
  });

  it("kısa etiket varyantları tanımlı", () => {
    expect(DEVICE_TYPE_LABELS_SHORT.PRINTER_3D_FDM).toBe("3D FDM");
    expect(DEVICE_TYPE_LABELS_SHORT.PRINTER_3D_RESIN).toBe("3D Reçine");
    expect(DEVICE_TYPE_LABELS_SHORT.OTHER).toBe("Diğer");
    expect(DEVICE_TYPE_LABELS_FULL.PRINTER_3D_FDM).toBe("3D FDM Yazıcı");
  });

  it("3D yazıcı filtresi iki alt tipi birlikte kapsar", () => {
    expect([...DEVICE_TYPE_FILTERS.PRINTER_3D].sort()).toEqual(
      ["PRINTER_3D_FDM", "PRINTER_3D_RESIN"].sort()
    );
    expect(DEVICE_TYPE_FILTER_LABELS.PRINTER_3D).toBe("3D Yazıcı");
  });

  it("filtreler tüm cihaz tiplerini kapsar", () => {
    const filtered = new Set(
      Object.entries(DEVICE_TYPE_FILTERS)
        .filter(([key]) => key !== "ALL")
        .flatMap(([, values]) => [...values])
    );
    expectSetEqualsMapKeys(filtered, DEVICE_TYPE_LABELS_FULL);
  });

  it("malzeme etiketleri RESIN dahil 5 değer içerir", () => {
    expect([...MATERIAL_TAGS].sort()).toEqual(["PLA", "PETG", "ABS", "TPU", "RESIN"].sort());
  });
});

describe("rol etiketleri", () => {
  it("rol kodları aynen korunur", () => {
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(["ADMIN", "SUPER_ADMIN", "USER"]);
  });

  it("her rol kodu Türkçe karşılığını basar", () => {
    expect(getRoleLabel("USER")).toBe("Görevli Öğrenci");
    expect(getRoleLabel("ADMIN")).toBe("Görevli Öğretmen");
    expect(getRoleLabel("SUPER_ADMIN")).toBe("Admin");
  });

  it("bilinmeyen ve boş rol için tire döner", () => {
    expect(getRoleLabel("BILINMEYEN")).toBe("-");
    expect(getRoleLabel(null)).toBe("-");
    expect(getRoleLabel(undefined)).toBe("-");
  });

  it("rol rozetleri üç rolü sabit tonlara bağlar", () => {
    expect(ROLE_TONES.USER).toBe("blue");
    expect(ROLE_TONES.ADMIN).toBe("green");
    expect(ROLE_TONES.SUPER_ADMIN).toBe("gray");
  });
});
