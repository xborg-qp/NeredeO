// Sade: Cihaz detayının yeni yol, başlık, bilgi ızgarası ve boş görsel düzenini doğrular.
// Teknik: Servisler, action'lar ve notFound vi.hoisted ile taklit edilir; next/link <a> üretir; sayfa doğrudan çağrılıp JSON.stringify ve renderToStaticMarkup çıktısı incelenir; ortak fixture ve render yardımcıları sonraki testlere açıktır.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Contributor = { displayName: string; avatarColor: string | null };
type Actor = { role: "USER" | "ADMIN" };
type Search = { success?: string; error?: string };
type DeviceRow = {
  id: number;
  name: string;
  deviceType: string;
  operationalStatus: string;
  brand: string | null;
  model: string | null;
  imagePath: string | null;
  area: { name: string } | null;
  locationNote: string | null;
  specifications: string | null;
  capabilities: string | null;
  supportedMaterials: Array<{ materialTag: string }>;
  issues: Array<{
    id: number;
    title: string;
    description: string | null;
    status: string;
    createdAt: Date;
  }>;
  compatibleConsumables: Array<{
    id: number;
    name: string;
    consumableType: string;
    unit: string;
    materialTag: string | null;
    stockQty: number;
    color: string | null;
  }>;
  createdBy: Contributor | null;
  approvedBy: Contributor | null;
};

const {
  getDevice,
  getActor,
  can,
  isProposalActor,
  notFound,
  createDeviceIssueAction,
  deleteDeviceIssueAction,
  proposeIssueAction,
  updateDeviceIssueStatusAction,
} = vi.hoisted(() => ({
  getDevice: vi.fn(async (): Promise<DeviceRow | null> => null),
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  can: vi.fn((): boolean => false),
  isProposalActor: vi.fn((): boolean => false),
  notFound: vi.fn((): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
  createDeviceIssueAction: vi.fn(async (): Promise<void> => {}),
  deleteDeviceIssueAction: vi.fn(async (): Promise<void> => {}),
  proposeIssueAction: vi.fn(async (): Promise<void> => {}),
  updateDeviceIssueStatusAction: vi.fn(async (): Promise<void> => {}),
}));

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { href: string; children: ReactNode }) =>
      createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/services/device.service", () => ({ getDevice }));
vi.mock("@/services/authorization", () => ({ can, getActor }));
vi.mock("@/lib/adminAccess", () => ({ isProposalActor }));
vi.mock("@/app/actions", () => ({
  createDeviceIssueAction,
  deleteDeviceIssueAction,
  proposeIssueAction,
  updateDeviceIssueStatusAction,
}));

import DeviceDetailPage from "./page";

const device: DeviceRow = {
  id: 7,
  name: "Ender 3 Pro",
  deviceType: "PRINTER_3D_FDM",
  operationalStatus: "ACTIVE",
  brand: "Creality",
  model: "E3P",
  imagePath: null,
  area: { name: "Atölye" },
  locationNote: "Tezgâh 2",
  specifications: "220x220x250 mm",
  capabilities: "PLA, PETG",
  supportedMaterials: [{ materialTag: "PLA" }, { materialTag: "PETG" }],
  issues: [
    {
      id: 11,
      title: "Nozzle tıkanıklığı",
      description: "Temizlendi",
      status: "OPEN",
      createdAt: new Date("2026-11-20T10:00:00Z"),
    },
  ],
  compatibleConsumables: [
    {
      id: 3,
      name: "PLA Filament",
      consumableType: "FILAMENT",
      unit: "GRAM",
      materialTag: "PLA",
      stockQty: 6,
      color: "#2563eb",
    },
  ],
  createdBy: { displayName: "Ayşe Yılmaz", avatarColor: "#2563eb" },
  approvedBy: { displayName: "Mehmet Demir", avatarColor: "#16a34a" },
};

async function load(id = "7", search: Search = {}) {
  return DeviceDetailPage({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve(search),
  });
}

async function render(id = "7", search: Search = {}) {
  return JSON.stringify(await load(id, search));
}

async function renderHtml(id = "7", search: Search = {}) {
  return renderToStaticMarkup(await load(id, search));
}

describe("cihaz detayı yolu ve bilgi düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDevice.mockResolvedValue(device);
    getActor.mockResolvedValue({ role: "ADMIN" });
    can.mockReturnValue(true);
    isProposalActor.mockReturnValue(false);
  });

  it("üst yol, başlık rozeti ve katkı rozetleri gösterilir", async () => {
    const html = await renderHtml();

    expect(html).toContain("← Envanter");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/devices"');
    expect(html).toContain("Ender 3 Pro");
    expect(html).toContain("Cihazlar");
    expect(html).not.toContain("Cihazlara dön");
    expect(html).toContain("Aktif / Kullanımda");
    expect(html).toContain("bg-green-100");
    expect(html).not.toContain('class="text-gray-600"');
    expect(html).toContain("Ekleyen");
    expect(html).toContain("Onaylayan");
  });

  it("pasif cihazda gri ton görünür", async () => {
    getDevice.mockResolvedValue({ ...device, operationalStatus: "PASSIVE" });

    const html = await renderHtml();
    expect(html).toContain("Pasif / Kullanılmıyor");
    expect(html).toContain("bg-gray-100");
    expect(html).not.toContain("bg-green-100");
  });

  it("bilinmeyen operasyonel durum gri ton ve ham etiketle gösterilir", async () => {
    getDevice.mockResolvedValue({ ...device, operationalStatus: "BILINMEYEN" });

    const html = await renderHtml();
    expect(html).toContain("BILINMEYEN");
    expect(html).toContain("bg-gray-100");
  });

  it("bilgi ızgarası Tür satırını taşır, Ad ve Durum satırlarını taşımaz", async () => {
    const html = await renderHtml();

    expect(html).toContain("grid-cols-2");
    expect(html).toContain(">Tür</dt>");
    expect(html).toContain("3D FDM Yazıcı");
    expect(html).toContain("Atölye");
    expect(html).not.toContain(">Ad</dt>");
    expect(html).not.toContain(">Durum</dt>");
  });

  it("görsel yoksa kesikli kutu gösterilir", async () => {
    const out = await render();

    expect(out).toContain("border-dashed");
    expect(out).toContain("border-gray-300");
    expect(out).toContain("Görsel eklenmemiş");
  });

  it("onaylayan yoksa yalnızca ekleyen rozeti görünür", async () => {
    getDevice.mockResolvedValue({ ...device, approvedBy: null });

    const out = await render();
    expect(out).toContain("Ekleyen");
    expect(out).not.toContain("Onaylayan");
  });

  it("mevcut arıza ve sarf bölümleri korunur", async () => {
    const out = await render();

    expect(out).toContain("Arıza Takibi");
    expect(out).toContain("Nozzle tıkanıklığı");
    expect(out).toContain("Uyumlu Sarf Malzemeleri");
    expect(out).toContain("PLA Filament");
    expect(getDevice).toHaveBeenCalledWith(7);
    expect(getActor).toHaveBeenCalledTimes(1);
  });

  it("pending mesajı yolun altında görünür", async () => {
    expect(await render("7", { success: "pending" })).toContain("Talebiniz onaya gönderildi.");
  });
});

describe("cihaz detayı geçersiz id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("abc ve 0 için notFound çağrılır", async () => {
    await expect(render("abc")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(render("0")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(notFound).toHaveBeenCalledTimes(2);
    expect(getDevice).not.toHaveBeenCalled();
  });
});
