// Sade: Admin eşya filtrelerinin URL, çip ve sonuç davranışını doğrular.
// Teknik: Saf yardımcılar doğrudan çağrılır; durum tone üzerinden, arama tr-TR case-fold ile süzülür.
import { describe, expect, it } from "vitest";
import { adminItemChips, adminItemQuery, filterAdminItems, readAdminItemFilters } from "./adminItemFilters";
import type { ItemWithArea } from "@/services/item.service";

function item(overrides: Partial<ItemWithArea> = {}): ItemWithArea {
  return {
    id: 1, name: "Dremel 3000", areaId: 1, area: { id: 1, name: "Atölye A" },
    quantityTotal: 5, quantityAvailable: 4, status: "calisiyor",
    createdBy: { displayName: "Ahmet", avatarColor: "#3B82F6" },
    approvedBy: null, imagePath: null, category: null, description: null,
    locationNote: null, createdById: 1, approvedById: null,
    createdAt: new Date(0), updatedAt: new Date(0), ...overrides,
  } as ItemWithArea;
}

const labels = { calisiyor: "Çalışıyor", arizali: "Arızalı" };

describe("adminItemFilters", () => {
  it("boş params varsayılan üretir", () => {
    expect(readAdminItemFilters({})).toEqual({ q: "", area: "", status: "", createdBy: "", error: "" });
  });
  it("çip bağlantıları diğer parametreleri ve hatayı korur", () => {
    const f = readAdminItemFilters({ q: "dremel", area: "1", status: "aktif", createdBy: "Ahmet", error: "notfound" });
    const chips = adminItemChips(f, (id) => (id === "1" ? "Atölye A" : id));
    expect(chips.map((c) => c.label)).toEqual(["Arama: dremel", "Alan: Atölye A", "Durum: Aktif / Stokta", "Ekleyen: Ahmet"]);
    expect(chips[0].href).toContain("area=1");
    expect(chips[0].href).toContain("error=notfound");
    expect(adminItemQuery(f, "q")).not.toContain("q=");
  });
  it("Türkçe büyük/küçük harfle arar ve alanı id ile süz er", () => {
    const f = readAdminItemFilters({ q: "İSTANBUL", area: "1" });
    const rows = [item({ name: "İstanbul Seti" }), item({ id: 2, name: "Ölçü" })];
    expect(filterAdminItems(rows, f, labels).map((r) => r.id)).toEqual([1]);
  });
  it("durumu tone üzerinden, ekleyeni null güvenli biçimde süz er", () => {
    const broken = item({ id: 3, status: "arizali" });
    const anonymous = item({ id: 4, createdBy: null, createdById: null });
    expect(filterAdminItems([item(), broken], readAdminItemFilters({ status: "arizali" }), labels).map((r) => r.id)).toEqual([3]);
    expect(filterAdminItems([anonymous], readAdminItemFilters({ createdBy: "Ahmet" }), labels)).toEqual([]);
  });
});
