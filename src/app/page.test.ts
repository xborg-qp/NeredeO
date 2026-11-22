// Sade: Ana envanter sayfasının başlık, filtre paneli ve çip düzenini doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir, next/link props döndürür; sayfa doğrudan çağrılıp React çıktısı JSON.stringify ile incelenir; DOM bağımlılığı eklenmez.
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

vi.mock("next/link", () => ({
  default: (props: { href: string; children: unknown }) => props,
}));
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

  it("filtre paneli ve kaldırılabilir çipler görünür", async () => {
    const out = await render({ q: "masa", kind: "device", status: "arizali" });

    expect(out).toContain('"type":"details"');
    expect(out).toContain("Filtreler");
    expect(out).toContain("Arama: masa");
    expect(out).toContain("Arızalı / Sorunlu");
    expect(out).toContain('"href":"/?q=masa&status=arizali"');
    expect(out).toContain('"href":"/"');
  });
});
