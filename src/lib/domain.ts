// Sade: Ekranda görünen etiketlerin (ör. "Aktif", "Bilgisayar") tek listesi; aynı kelimeyi her yerde aynı yazmak için.
// Teknik: Record<string,string> etiket haritaları ve Set kümeleri; eski Faz 1 sabitleri yeni birleşik Device/Consumable sabitleriyle yan yana durur. getLabel/formatPrinterName saf yardımcılardır.
export const PRINTER_KIND_LABELS: Record<string, string> = {
  "3D_FDM": "3D FDM Yazıcı",
  "3D_RESIN": "3D Reçine Yazıcı",
  "2D": "2D Yazıcı",
};

export const PRINTER_KIND_LABELS_SHORT: Record<string, string> = {
  "3D_FDM": "3D FDM",
  "3D_RESIN": "3D Reçine",
  "2D": "2D Yazıcı",
};

export const PRINTER_OPERATIONAL_LABELS: Record<string, string> = {
  ACTIVE: "Aktif / Kullanımda",
  PASSIVE: "Pasif / Kullanılmıyor",
};

export const CONSUMABLE_TYPE_LABELS: Record<string, string> = {
  FILAMENT: "Filament (3D)",
  TONER: "Toner",
  CARTRIDGE: "Kartuş",
};

export const DEVICE_TYPE_LABELS: Record<string, string> = {
  COMPUTER: "Bilgisayar",
  SMART_BOARD: "Akıllı Tahta",
  CONSOLE: "Konsol (PS5 vb.)",
  OTHER: "Diğer Teknolojik Alet",
};

export const ISSUE_STATUS_LABELS: Record<string, string> = {
  OPEN: "Açık",
  IN_PROGRESS: "İşlemde",
  RESOLVED: "Çözüldü",
};

// Mevcut (Faz 1) kapalı kümeler — eski import'lar korunur.
export const PRINTER_KINDS = new Set(Object.keys(PRINTER_KIND_LABELS));
export const LEGACY_CONSUMABLE_TYPES = new Set(Object.keys(CONSUMABLE_TYPE_LABELS));
export const LEGACY_DEVICE_TYPES = new Set(Object.keys(DEVICE_TYPE_LABELS));
export const DEVICE_ISSUE_STATUSES = new Set(Object.keys(ISSUE_STATUS_LABELS));
export const OPERATIONAL_STATUSES = new Set(Object.keys(PRINTER_OPERATIONAL_LABELS));
export const DEFAULT_ITEM_STATUS_KEYS = new Set(["calisiyor", "arizali", "kayip", "bakimda"]);

// Yeni birleşik Device modeli (Aşama B) için tek kaynak.
export const DEVICE_TYPE_LABELS_FULL: Record<string, string> = {
  PRINTER_3D_FDM: "3D FDM Yazıcı",
  PRINTER_3D_RESIN: "3D Reçine Yazıcı",
  PRINTER_2D: "2D Yazıcı",
  COMPUTER: "Bilgisayar",
  SMART_BOARD: "Akıllı Tahta",
  CONSOLE: "Konsol (PS5 vb.)",
  OTHER: "Diğer",
};

export const DEVICE_TYPE_LABELS_SHORT: Record<string, string> = {
  PRINTER_3D_FDM: "3D FDM",
  PRINTER_3D_RESIN: "3D Reçine",
  PRINTER_2D: "2D Yazıcı",
  COMPUTER: "Bilgisayar",
  SMART_BOARD: "Akıllı Tahta",
  CONSOLE: "Konsol",
  OTHER: "Diğer",
};

export const DEVICE_TYPES = new Set(Object.keys(DEVICE_TYPE_LABELS_FULL));

export const DEVICE_TYPE_FILTERS = {
  ALL: [],
  COMPUTER: ["COMPUTER"],
  SMART_BOARD: ["SMART_BOARD"],
  CONSOLE: ["CONSOLE"],
  PRINTER_3D: ["PRINTER_3D_FDM", "PRINTER_3D_RESIN"],
  PRINTER_2D: ["PRINTER_2D"],
  OTHER: ["OTHER"],
} as const;

export const DEVICE_TYPE_FILTER_LABELS: Record<string, string> = {
  ALL: "Tümü",
  COMPUTER: "Bilgisayar",
  SMART_BOARD: "Akıllı Tahta",
  CONSOLE: "Konsol",
  PRINTER_3D: "3D Yazıcı",
  PRINTER_2D: "Yazıcı",
  OTHER: "Diğer",
};

// Yeni genel Consumable modeli (Aşama B) için tek kaynak.
export const CONSUMABLE_TYPE_LABELS_FULL: Record<string, string> = {
  FILAMENT: "Filament",
  TONER: "Toner",
  CARTRIDGE: "Kartuş",
  SOLDER: "Lehim & Elektronik Sarf",
  PAPER: "Kağıt / Baskı",
  GENERAL: "Genel Sarf",
};

export const CONSUMABLE_TYPES = new Set(Object.keys(CONSUMABLE_TYPE_LABELS_FULL));

export const CONSUMABLE_UNIT_LABELS: Record<string, string> = {
  ADET: "Adet",
  RULO: "Rulo",
  GRAM: "Gram",
  METRE: "Metre",
  PAKET: "Paket",
};

export const CONSUMABLE_UNITS = new Set(Object.keys(CONSUMABLE_UNIT_LABELS));

export const MATERIAL_TAG_LABELS: Record<string, string> = {
  PLA: "PLA",
  PETG: "PETG",
  ABS: "ABS",
  TPU: "TPU",
  RESIN: "Reçine",
};

export const MATERIAL_TAGS = new Set(Object.keys(MATERIAL_TAG_LABELS));

/** Birleşik envanter kartlarında kullanılan kayıt türü etiketleri. */
export const INVENTORY_KIND_LABELS: Record<string, string> = {
  item: "Eşya",
  device: "Cihaz",
  consumable: "Sarf Malzeme",
};

export function getLabel(map: Record<string, string>, key: string | null | undefined, fallback = "-"): string {
  if (!key) return fallback;
  return map[key] || key;
}

export function formatPrinterName(brand?: string | null, model?: string | null): string {
  return [brand, model].filter(Boolean).join(" ");
}

/** Rol kodları yetkide aynen kalır; yalnızca ekranda gösterilen Türkçe karşılıklar değişir. */
export const ROLE_LABELS: Record<string, string> = {
  USER: "Görevli Öğrenci",
  ADMIN: "Görevli Öğretmen",
  SUPER_ADMIN: "Admin",
};

export const ROLE_TONES: Record<string, "blue" | "green" | "gray"> = {
  USER: "blue",
  ADMIN: "green",
  SUPER_ADMIN: "gray",
};

export function getRoleLabel(role: string | null | undefined): string {
  if (!role) return "-";
  return ROLE_LABELS[role] || "-";
}
