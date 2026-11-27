// Sade: Ana envanter sayfasının başlık, filtre, kart ve boş durum düzenini doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir, next/link <a> üretir; sayfa doğrudan çağrılıp React çıktısı JSON.stringify ile, alt bileşen metinleri react-dom/server ile incelenir; DOM bağımlılığı eklenmez.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Contributor = { displayName: string; avatarColor: string | null };
type InventoryRow = {
  kind: "item" | "device" | "consumable";
  id: number;
  name: string;
  subtitle: string;
  areaName: string | null;
  imagePath: string | null;
  href: string;
  status?: string;
  quantityAvailable?: number;
  quantityTotal?: number;
  stockQty?: number;
  createdBy: Contributor | null;
  approvedBy: Contributor | null;
};
type AreaRow = { id: number; name: string };
type StatusRow = { key: string; label: string };
type HomeParams = { q?: string; area?: string; kind?: string; status?: string };

const { listInventory, listAreas, listStatuses } = vi.hoisted(() => ({
  listInventory: vi.fn(async (): Promise<InventoryRow[]> => []),
  listAreas: vi.fn(async (): Promise<AreaRow[]> => []),
  listStatuses: vi.fn(async (): Promise<StatusRow[]> => []),
}));

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { href: string; children: unknown }) =>
      createElement("a", { href: props.href }, props.children as ReactNode),
  };
});
vi.mock("@/components/EmptyStateLottie", () => ({ default: () => "LOTTIE" }));
vi.mock("@/services/item.service", () => ({ listInventory }));
vi.mock("@/services/admin.service", () => ({ listAreas, listStatuses }));

import HomePage from "./page";

const entries: InventoryRow[] = [
  {
    kind: "item", id: 1, name: "Masa", subtitle: "Ahşap masa", areaName: "Sınıf 1",
    imagePath: null, href: "/admin/items/1", status: "calisiyor",
    quantityAvailable: 2, quantityTotal: 3, createdBy: null, approvedBy: null,
  },
  {
    kind: "device", id: 2, name: "Projeksiyon", subtitle: "Epson", areaName: "Sınıf 2",
    imagePath: null, href: "/admin/devices/2", status: "ACTIVE", createdBy: null, approvedBy: null,
  },
];

async function render(params: HomeParams = {}) {
  const element = await HomePage({ searchParams: Promise.resolve(params) });
  return JSON.stringify(element);
}

async function renderHtml(params: HomeParams = {}) {
  const element = await HomePage({ searchParams: Promise.resolve(params) });
  return renderToStaticMarkup(element);
}

describe("ana envanter sayfası görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listInventory.mockResolvedValue(entries);
    listAreas.mockResolvedValue([{ id: 1, name: "Sınıf 1" }]);
    listStatuses.mockResolvedValue([{ key: "calisiyor", label: "Çalışıyor" }]);
  });

  it("başlıkta kısa açıklama ve kayıt sayısı rozeti görünür", async () => {
    const out = await render();

    expect(out).toContain("Eşyalar, cihazlar ve sarf malzemeleri.");
    expect(out).toContain("2 kayıt");
    expect(out).toContain("rounded-full border border-blue-200 bg-blue-50");
    expect(out).not.toContain("kayıt bulundu.");
  });

  it("filtre değerleri değişince form yeniden mount olur", async () => {
    // Sade: Çip veya Temizle tıklamasından sonra arama kutusu ve select'ler URL'deki değerleri gösterir.
    // Teknik: Kontrolsüz alanların DOM'u yeniden kullanılmaması için formun React key'i aktif filtrelerden türetilir; key olmadan defaultValue güncelense bile kullanıcının yazdığı değer kalır.
    const out = await render({ q: "masa", kind: "device" });

    expect(out).toContain('"key":"q=masa&kind=device&area=&status="');
  });

  it("filtre paneli ve kaldırılabilir çipler görünür", async () => {
    const html = await renderHtml({ q: "masa", status: "arizali" });
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));

    expect(html).toContain("Filtrele");
    expect(html).not.toContain("Filtrele ▾");
    expect(html).toMatch(/<summary[^>]*>Filtrele<\/summary>/);
    expect(html).not.toContain('>Filtreler ▾<');
    expect(form).toContain("Uygula");
    expect(form).toContain("Arama: masa");
    expect(form).toContain("Arızalı / Sorunlu");
    expect(form).toContain('href="/?q=masa'); // status çipi kendi parametresini kaldırır, q korunur
    expect(form).toContain('href="/?status=arizali'); // q çipi kendi parametresini kaldırır, status korunur
    expect(html.slice(html.indexOf("</form>"))).not.toContain("Arama: masa");
  });

  it("kayıtlar tek satırlık büyük kartlarla çizilir", async () => {
    const out = await render();

    expect(out).toContain("w-[170px]");
    expect(out).toContain("text-xl font-bold");
    expect(out).toContain("border-t");
    expect(out).toContain("Detay →");
    expect(out).not.toContain("sm:grid-cols-2");
  });

  it("görseli olmayan kayıtta yer tutucu, katkı sahibi yoksa Bilinmiyor görünür", async () => {
    const html = await renderHtml();

    expect(html).toContain("Fotoğraf eklenmedi");
    expect(html).toContain("Bilinmiyor");
  });

  it("ekleyen kartın sağ üstünde, durum rozeti alt şeritte görünür", async () => {
    const html = await renderHtml();
    const cardStart = html.indexOf('<div class="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4">');
    const bottomStart = html.indexOf('class="flex items-center justify-between gap-2 border-t px-4 py-3"');
    const cardEnd = html.indexOf("</div></div>", bottomStart);
    const top = html.slice(cardStart, bottomStart);
    const bottom = html.slice(bottomStart, cardEnd);

    expect(top).toContain("Bilinmiyor");
    expect(top).not.toContain("Çalışıyor");
    expect(bottom).toContain("Çalışıyor");
    expect(bottom).not.toContain("Bilinmiyor");
    expect(bottom).toContain("Detay →");
  });

  it("hiç kayıt yoksa ayrı boş durum ve ilk kayıt bağlantısı görünür", async () => {
    listInventory.mockResolvedValue([]);

    const out = await render();
    const html = await renderHtml();

    expect(out).toContain("Henüz envanter kaydı yok.");
    expect(out).toContain("İlk kaydı ekle");
    expect(out).toContain('"href":"/admin/items/new"');
    expect(html).toContain("LOTTIE");
  });

  it("filtre sonucu boşsa filtre boş mesajı görünür", async () => {
    const out = await render({ kind: "consumable" });
    const html = await renderHtml({ kind: "consumable" });

    expect(out).toContain("Filtrelerle eşleşen kayıt yok.");
    expect(out).toContain("Filtreleri temizle");
    expect(out).not.toContain("Henüz envanter kaydı yok.");
    expect(html).toContain("LOTTIE");
  });
});
