// Sade: Cihazlar listesinin başlık, filtre, kart ve boş durum düzenini doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir; next/link <a>, EmptyStateLottie "LOTTIE" üretir; sayfa doğrudan çağrılıp React çıktısı JSON.stringify ve renderToStaticMarkup ile incelenir.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DeviceListItem } from "@/services/device.service";

type AreaRow = { id: number; name: string };
type DevicesParams = { q?: string; type?: string; area?: string };

const { listDevices, listAreas } = vi.hoisted(() => ({
  listDevices: vi.fn(async (): Promise<DeviceListItem[]> => []),
  listAreas: vi.fn(async (): Promise<AreaRow[]> => []),
}));

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { href: string; children: unknown }) =>
      createElement("a", { href: props.href }, props.children as ReactNode),
  };
});
vi.mock("@/components/EmptyStateLottie", () => ({ default: () => "LOTTIE" }));
vi.mock("@/services/device.service", () => ({ listDevices }));
vi.mock("@/services/admin.service", () => ({ listAreas }));

import DevicesPage from "./page";

const devices: DeviceListItem[] = [
  {
    id: 1,
    name: "Dell OptiPlex 7010",
    deviceType: "COMPUTER",
    brand: "Dell",
    model: "OptiPlex 7010",
    areaId: 1,
    area: { name: "Robotik Atölyesi" },
    locationNote: null,
    specifications: null,
    capabilities: null,
    operationalStatus: "ACTIVE",
    imagePath: null,
    createdById: null,
    createdBy: null,
    approvedById: null,
    approvedBy: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    _count: { issues: 2 },
  },
  {
    id: 2,
    name: "Akıllı Tahta",
    deviceType: "SMART_BOARD",
    brand: null,
    model: null,
    areaId: 1,
    area: { name: "Robotik Atölyesi" },
    locationNote: null,
    specifications: null,
    capabilities: null,
    operationalStatus: "PASSIVE",
    imagePath: null,
    createdById: null,
    createdBy: null,
    approvedById: null,
    approvedBy: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    _count: { issues: 0 },
  },
];

async function render(params: DevicesParams = {}) {
  const element = await DevicesPage({ searchParams: Promise.resolve(params) });
  return JSON.stringify(element);
}

async function renderHtml(params: DevicesParams = {}) {
  const element = await DevicesPage({ searchParams: Promise.resolve(params) });
  // Tarayıcı öznitelikte &amp; değerini & olarak görür; sabit markup çıkışını buna göre normalize et.
  return renderToStaticMarkup(element).replaceAll("&amp;", "&");
}

describe("cihazlar listesi görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listDevices.mockResolvedValue(devices);
    listAreas.mockResolvedValue([{ id: 1, name: "Robotik Atölyesi" }]);
  });

  it("üstte tür sekmeleri yok, geri bağlantı ve rozet var", async () => {
    const html = await renderHtml();

    expect(html).toContain("← Envanter");
    expect(html).toContain("2 kayıt");
    expect(html).not.toContain('aria-label="Cihaz türü filtresi"');
    expect(html).not.toContain("Tümü</a>");
  });

  it("tür seçimi panelde, çipler kaldırılabilir", async () => {
    const html = await renderHtml({ q: "dell", type: "COMPUTER", area: "Robotik Atölyesi" });
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));

    expect(listDevices).toHaveBeenCalledWith({ type: "COMPUTER", search: "dell" });
    expect(form).toContain("Filtrele");
    expect(form).not.toContain("Filtrele ▾");
    expect(form).toMatch(/<summary[^>]*>Filtrele<\/summary>/);
    expect(form).toContain("Uygula");
    expect(form).toContain('name="type"');
    expect(form).toContain("Tür: Bilgisayar");
    expect(form).toContain("Arama: dell");
    expect(form).toContain('href="/devices?q=dell&area=Robotik+At%C3%B6lyesi"');
    expect(form).toContain('href="/devices?q=dell&type=COMPUTER"');
  });

  it("filtre değişince form yeniden mount olur", async () => {
    const out = await render({ type: "COMPUTER" });

    expect(out).toContain('"key":"q=&type=COMPUTER&area="');
  });

  it("geçersiz tür ALL'e düşer", async () => {
    await render({ type: "BOGUS" });

    expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "" });
  });

  it("tek satır kart, alan filtresi ve iki rozet görünür", async () => {
    const html = await renderHtml({ area: "Robotik Atölyesi" });

    expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "" });
    expect(html).toContain("Bilgisayar · Robotik Atölyesi");
    expect(html).toContain("Dell OptiPlex 7010");
    expect(html).toContain("Aktif / Kullanımda");
    expect(html).toContain("Açık arıza: 2");
    expect(html).not.toContain("Açık arıza: 0");
    expect(html).toContain("Detay →");
    expect(html).toContain("w-[170px]");
    expect(html).not.toContain("sm:grid-cols-2");
  });

  it("ham liste boşsa ilk cihaz bağlantısı görünür", async () => {
    listDevices.mockResolvedValueOnce([]);
    const empty = await renderHtml();

    expect(empty).toContain("Henüz cihaz yok.");
    expect(empty).toContain('href="/admin/devices/new"');
    expect(empty).toContain("LOTTIE");
  });

  it("arama sonucu boşsa temizleme bağlantısı görünür", async () => {
    listDevices.mockResolvedValueOnce([]);
    const filtered = await renderHtml({ q: "zzzz" });

    expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "zzzz" });
    expect(filtered).toContain("Filtrelerle eşleşen cihaz yok.");
    expect(filtered).toContain("Filtreleri temizle");
    expect(filtered).toContain("LOTTIE");
    expect(filtered).not.toContain("Henüz cihaz yok.");
    expect(filtered).not.toContain('href="/admin/devices/new"');
  });

  it("tür filtresi sonucu boşsa temizleme bağlantısı görünür", async () => {
    listDevices.mockResolvedValueOnce([]);
    const filtered = await renderHtml({ type: "COMPUTER" });

    expect(listDevices).toHaveBeenCalledWith({ type: "COMPUTER", search: "" });
    expect(filtered).toContain("Filtrelerle eşleşen cihaz yok.");
    expect(filtered).toContain("Filtreleri temizle");
    expect(filtered).toContain("LOTTIE");
    expect(filtered).not.toContain("Henüz cihaz yok.");
    expect(filtered).not.toContain('href="/admin/devices/new"');
  });

  it("alan filtresi sonucu boşsa temizleme bağlantısı görünür", async () => {
    const filtered = await renderHtml({ area: "Olmayan Atölye" });

    expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "" });
    expect(filtered).toContain("Filtrelerle eşleşen cihaz yok.");
    expect(filtered).toContain("Filtreleri temizle");
    expect(filtered).toContain("LOTTIE");
  });
});
