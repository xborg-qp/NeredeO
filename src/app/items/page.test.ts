// Sade: Eşyalar listesinin başlık, filtre, kart ve boş durum düzenini doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir; next/link <a>, EmptyStateLottie "LOTTIE" üretir; sayfa doğrudan çağrılıp React çıktısı JSON.stringify ve renderToStaticMarkup ile incelenir.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ItemWithArea } from "@/services/item.service";

type AreaRow = { id: number; name: string };
type StatusRow = { key: string; label: string };
type ItemsParams = { q?: string; type?: string; area?: string };

const { listItems, listAreas, listStatuses } = vi.hoisted(() => ({
  listItems: vi.fn(async (): Promise<ItemWithArea[]> => []),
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
vi.mock("@/services/item.service", () => ({ listItems }));
vi.mock("@/services/admin.service", () => ({ listAreas, listStatuses }));

import ItemsPage from "./page";

const items: ItemWithArea[] = [
  {
    id: 1,
    name: "Darbeli Matkap",
    category: "Alet",
    areaId: 1,
    area: { id: 1, name: "Robotik Atölyesi" },
    locationNote: null,
    quantityTotal: 4,
    quantityAvailable: 3,
    status: "calisiyor",
    description: null,
    imagePath: null,
    createdById: null,
    createdBy: null,
    approvedById: null,
    approvedBy: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  {
    id: 2,
    name: "Havya Seti",
    category: "Elektronik",
    areaId: 1,
    area: { id: 1, name: "Robotik Atölyesi" },
    locationNote: null,
    quantityTotal: 4,
    quantityAvailable: 3,
    status: "calisiyor",
    description: null,
    imagePath: null,
    createdById: null,
    createdBy: null,
    approvedById: null,
    approvedBy: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  },
];

async function render(params: ItemsParams = {}) {
  const element = await ItemsPage({ searchParams: Promise.resolve(params) });
  return JSON.stringify(element);
}

async function renderHtml(params: ItemsParams = {}) {
  const element = await ItemsPage({ searchParams: Promise.resolve(params) });
  return renderToStaticMarkup(element);
}

describe("eşyalar listesi görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listItems.mockResolvedValue(items);
    listAreas.mockResolvedValue([{ id: 1, name: "Robotik Atölyesi" }]);
    listStatuses.mockResolvedValue([{ key: "calisiyor", label: "Çalışıyor" }]);
  });

  it("geri bağlantı, başlık ve kayıt rozeti görünür", async () => {
    const out = await render();

    expect(out).toContain("← Envanter");
    expect(out).toContain("2 kayıt");
    expect(out).toContain("rounded-full border border-blue-200 bg-blue-50");
    expect(out).not.toContain("eşya bulundu.");
  });

  it("arama açık, alan panelde, çipler kaldırılabilir", async () => {
    const html = await renderHtml({ q: "matkap", area: "Robotik Atölyesi" });

    expect(html).toContain("Filtrele");
    expect(html).not.toContain("Filtrele ▾");
    expect(html).toMatch(/<summary[^>]*>Filtrele<\/summary>/);
    expect(html).toContain("Uygula");
    expect(html).toContain("Arama: matkap");
    expect(html).toContain("Alan: Robotik Atölyesi");
    expect(html).toContain('href="/items?area=Robotik+At%C3%B6lyesi"');
    expect(html).toContain('href="/items?q=matkap"');
  });

  it("filtre değişince form yeniden mount olur", async () => {
    const out = await render({ q: "matkap" });

    expect(out).toContain('"key":"q=matkap&type=&area="');
  });

  it("tek satır kart, ekleyen ve alt şerit görünür", async () => {
    const html = await renderHtml();

    expect(html).toContain("w-[170px]");
    expect(html).toContain("text-xl font-bold");
    expect(html).toContain("Fotoğraf eklenmedi");
    expect(html).toContain("Bilinmiyor");
    expect(html).toContain("3 / 4");
    const top = html.slice(html.indexOf('class="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4"'), html.indexOf('class="flex items-center justify-between gap-2 border-t'));
    const bottom = html.slice(html.indexOf('class="flex items-center justify-between gap-2 border-t'));
    expect(top).toContain("Bilinmiyor");
    expect(top).not.toContain("Çalışıyor");
    expect(bottom).toContain("Çalışıyor");
    expect(bottom).toContain("Detay →");
    expect(html).not.toContain("sm:grid-cols-2");
  });

  it("ham liste boşsa ilk kayıt bağlantısı görünür", async () => {
    listItems.mockResolvedValue([]);
    const html = await renderHtml();

    expect(html).toContain("Henüz eşya yok.");
    expect(html).toContain('href="/admin/items/new"');
    expect(html).toContain("LOTTIE");
  });

  it("filtre sonucu boşsa temizleme bağlantısı görünür", async () => {
    const html = await renderHtml({ q: "zzzz" });

    expect(html).toContain("Filtrelerle eşleşen eşya yok.");
    expect(html).toContain("Filtreleri temizle");
    expect(html).toContain("LOTTIE");
  });
});
