// Sade: Admin eşya yönetiminin kart düzenini, filtrelerini ve boş durumlarını doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir; sayfa doğrudan çağrılıp statik HTML incelenir.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ItemWithArea } from "@/services/item.service";

const mocks = vi.hoisted(() => ({
  listItems: vi.fn(async (): Promise<ItemWithArea[]> => []),
  listAreas: vi.fn(async () => [{ id: 1, name: "Atölye A" }]),
  listStatuses: vi.fn(async () => [{ key: "calisiyor", label: "Çalışıyor" }]),
  getAdminDashboard: vi.fn(async () => ({ items: 24, devices: 12, consumables: 18, areas: 5, statuses: 4, openIssues: 3 })),
  deleteItemAction: vi.fn(async () => {}),
  getActor: vi.fn(async () => ({ id: 4, role: "SUPER_ADMIN" })),
  can: vi.fn(() => false),
}));
vi.mock("@/services/authorization", () => ({ getActor: mocks.getActor, can: mocks.can }));
vi.mock("@/services/item.service", () => ({ listItems: mocks.listItems }));
vi.mock("@/services/admin.service", () => ({ listAreas: mocks.listAreas, listStatuses: mocks.listStatuses, getAdminDashboard: mocks.getAdminDashboard }));
vi.mock("@/app/actions", () => ({ deleteItemAction: mocks.deleteItemAction }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});
vi.mock("@/components/EmptyStateLottie", () => ({ default: () => "LOTTIE" }));

import AdminPage from "./page";

const item = {
  id: 1, name: "Dremel 3000", areaId: 1, area: { id: 1, name: "Atölye A" },
  quantityTotal: 5, quantityAvailable: 4, status: "calisiyor",
  createdBy: { displayName: "Ahmet", avatarColor: "#3B82F6" },
  approvedBy: null, imagePath: null, category: null, description: null,
  locationNote: null, createdById: 1, approvedById: null,
  createdAt: new Date(0), updatedAt: new Date(0),
} as ItemWithArea;

async function render(params: Record<string, string> = {}) {
  const element = await AdminPage({ searchParams: Promise.resolve(params) });
  return renderToStaticMarkup(element);
}

describe("admin eşya yönetimi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listItems.mockResolvedValue([item]);
    mocks.getActor.mockResolvedValue({ id: 4, role: "SUPER_ADMIN" } as never);
    mocks.can.mockReturnValue(false);
  });

  it("Excel'e Aktar butonu yalnızca süper adminede görünür", async () => {
    const adminHtml = await render();
    expect(adminHtml).not.toContain("/admin/export");
    expect(adminHtml).not.toContain("Aktar");

    mocks.can.mockReturnValue(true);
    const superHtml = await render();
    expect(superHtml).toContain('href="/admin/export"');
    expect(superHtml).toContain("Excel&#x27;e Aktar");
  });

  it("pano korunur, rozet filtreli sayıyı gösterir", async () => {
    const html = await render({ q: "dremel" });
    expect(html).toContain("24");
    expect(html).toContain("1 kayıt");
    expect(html).toContain("bg-green-600");
    expect(html).not.toContain("<table");
    expect(html).toContain("Eşya Yönetimi");
    const heading = html.indexOf("Eşya Yönetimi");
    const badge = html.indexOf("1 kayıt");
    const description = html.indexOf("Eşyaları ekleyin, düzenleyin veya silin.");
    const button = html.indexOf("+ Yeni Eşya");
    expect(heading).toBeGreaterThan(-1);
    expect(badge).toBeGreaterThan(heading);
    expect(badge).toBeLessThan(description);
    expect(badge).toBeLessThan(button);
    expect(html).toMatch(/<div class="flex items-center gap-3">/);
    expect(html).toMatch(/<h1 class="text-2xl font-bold">Eşya Yönetimi<\/h1>/);
    expect(html).toMatch(/<p class="text-gray-600">Eşyaları/);
  });

  it("arama açık, diğer alanlar panelde, çipler kaldırılabilir", async () => {
    const html = await render({ q: "dremel", area: "1", status: "aktif", createdBy: "Ahmet", error: "notfound" });
    expect(html).toContain("Filtrele");
    expect(html).not.toContain("Filtrele ▾");
    expect(html).toMatch(/<summary[^>]*>Filtrele<\/summary>/);
    expect(html).toContain("Durum: Aktif / Stokta");
    expect(html).toContain("Alan: Atölye A");
    expect(html).toContain("Ekleyen: Ahmet");
    expect(html).toContain("Kayıt bulunamadı.");
    expect(html).toContain("Temizle");
  });

  it("kartta görsel, ekleyen ve alt işlem şeridi bulunur", async () => {
    const html = await render();
    expect(html).toContain("w-[170px]");
    expect(html).toContain("ATÖLYE A");
    expect(html).toContain("Düzenle");
    expect(html).toContain("Görüntüle");
    expect(html).toContain("Sil");
    expect(html).toContain("Detay →");
    expect(html.match(/href="\/items\/1"/g)?.length).toBe(2);
    expect(html).toContain("<form");
  });

  it("ham liste ve filtre sonucu ayrı boş durum gösterir", async () => {
    mocks.listItems.mockResolvedValueOnce([]);
    const empty = await render();
    expect(empty).toContain("LOTTIE");
    expect(empty).toContain("Henüz eşya yok.");
    expect(empty).toContain("İlk kaydı ekle");

    const filtered = await render({ q: "olmayan" });
    expect(filtered).toContain("Filtrelerle eşleşen eşya yok.");
    expect(filtered).toContain("Filtreleri temizle");
  });
});
