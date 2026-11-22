// Sade: Eşya detayının yeni yol, görsel, bilgi ve panel düzenini doğrular.
// Teknik: Servisler ve action vi.hoisted ile taklit edilir; next/link <a> üretir, panel test çıktısı için basit div'e indirgenir; sayfa doğrudan çağrılıp JSON.stringify ile incelenir.
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Contributor = { displayName: string; avatarColor: string | null };
type ItemRow = {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  locationNote: string | null;
  quantityTotal: number;
  quantityAvailable: number;
  status: string;
  imagePath: string | null;
  area: { id: number; name: string };
  createdBy: Contributor | null;
  approvedBy: Contributor | null;
  updatedAt: Date;
};
type StatusRow = { key: string; label: string };
type Actor = { role: "USER" | "ADMIN" };

const { getItem, listStatuses, getActor, adjustStockAction } = vi.hoisted(() => ({
  getItem: vi.fn(async (id: number): Promise<ItemRow | null> => {
    void id;
    return null;
  }),
  listStatuses: vi.fn(async (): Promise<StatusRow[]> => []),
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  adjustStockAction: vi.fn(async () => {}),
}));

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { href: string; children: ReactNode }) =>
      createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("@/components/StockUpdatePanel", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { submitLabel: string; quantityAvailable: number; quantityTotal: number }) =>
      createElement("div", null, `PANEL:${props.submitLabel}:${props.quantityAvailable}/${props.quantityTotal}`),
  };
});
vi.mock("@/services/item.service", () => ({ getItem }));
vi.mock("@/services/admin.service", () => ({ listStatuses }));
vi.mock("@/services/authorization", () => ({ getActor }));
vi.mock("@/app/actions", () => ({ adjustStockAction }));

import ItemDetailPage from "./page";

const item: ItemRow = {
  id: 7,
  name: "Projeksiyon Cihazı",
  description: "Sınıf 2-B için projeksiyon.",
  category: "Sınıf donanımı",
  locationNote: "Dolap 3, üst raf",
  quantityTotal: 6,
  quantityAvailable: 4,
  status: "calisiyor",
  imagePath: "/uploads/mangala.jpg",
  area: { id: 1, name: "Sınıf 2-B" },
  createdBy: { displayName: "Ayşe Yılmaz", avatarColor: "#2563eb" },
  approvedBy: { displayName: "Mehmet Demir", avatarColor: "#16a34a" },
  updatedAt: new Date("2026-11-22T12:00:00Z"),
};

async function render() {
  const element = await ItemDetailPage({
    params: Promise.resolve({ id: "7" }),
    searchParams: Promise.resolve({}),
  });
  return JSON.stringify(element);
}

describe("eşya detayı görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getItem.mockResolvedValue(item);
    listStatuses.mockResolvedValue([{ key: "calisiyor", label: "Çalışıyor" }]);
    getActor.mockResolvedValue({ role: "USER" });
    adjustStockAction.mockResolvedValue(undefined);
  });

  it("üst yol, kırpılmayan görsel, rozet, sol etiketli satırlar ve paneli gösterir", async () => {
    const out = await render();

    expect(out).toContain("← Envanter");
    expect(out).toContain('"href":"/"');
    expect(out).toContain('"href":"/items"');
    expect(out).not.toContain("Eşyalara dön");
    expect(out).toContain("object-contain");
    expect(out).not.toContain("object-cover");
    expect(out).toContain("Çalışıyor");
    expect(out).not.toContain("Durum:");
    expect(out).toContain("Sınıf 2-B");
    expect(out).toContain("4 / 6");
    expect(out).toContain('"submitLabel":"Onaya Gönder"');
    expect(out).toContain('"quantityAvailable":4');
    expect(out).toContain('"quantityTotal":6');
    expect(out).toContain("Açıklama");
    expect(out).toContain("Son güncelleme");
    expect(out).not.toContain("Hızlı Stok Güncelleme");
  });

  it("stock sorgu anahtarı mesajı yolun altında gösterilir", async () => {
    const element = await ItemDetailPage({
      params: Promise.resolve({ id: "7" }),
      searchParams: Promise.resolve({ stock: "1" }),
    });

    expect(JSON.stringify(element)).toContain("Stok güncellendi.");
  });

  it("onay yetkisinde panel düğmesi Güncelle olur", async () => {
    getActor.mockResolvedValue({ role: "ADMIN" });

    expect(await render()).toContain('"submitLabel":"Güncelle"');
  });

  it("adet sıfırsa durum rozeti Stok yok yazar", async () => {
    getItem.mockResolvedValue({ ...item, quantityAvailable: 0 });

    expect(await render()).toContain("Stok yok");
  });

  it("kategori ve konum boşsa satırlar görünmez", async () => {
    getItem.mockResolvedValue({ ...item, category: null, locationNote: null });

    const out = await render();
    expect(out).not.toContain("Kategori");
    expect(out).not.toContain("Konum detayı");
  });

  it("açıklama hafif gri kutuda görünür", async () => {
    const out = await render();
    expect(out).toContain("bg-gray-50");
    expect(out).toContain("Sınıf 2-B için projeksiyon.");
  });

  it("açıklama yoksa kutu çizilmez", async () => {
    getItem.mockResolvedValue({ ...item, description: null });
    const out = await render();
    expect(out).not.toContain("bg-gray-50");
    expect(out).not.toContain("Açıklama");
  });
});
