// Sade: Yönetim sekmelerinin hangi grubun açılacağını belirler.
// Teknik: Tam eşleşme, en uzun önek ve boş liste durumları saf fonksiyon üzerinden doğrulanır.
import { describe, expect, it } from "vitest";
import { resolveActiveKey, type AdminNavGroup } from "./adminNav";

const groups: AdminNavGroup[] = [
  { title: "Ürün", links: [{ href: "/admin", label: "Eşyalar" }] },
  { title: "Onay", links: [{ href: "/admin/requests", label: "Kuyruk" }] },
  { title: "Öneri", links: [{ href: "/admin/items/new", label: "Yeni Eşya Önerisi" }] },
];

describe("resolveActiveKey", () => {
  it("tam eşleşmeyi önekten önce seçer", () => {
    expect(resolveActiveKey(groups, "/admin/items/new")).toBe("Öneri");
  });
  it("en uzun öneği seçer", () => {
    expect(resolveActiveKey(groups, "/admin/items/3/edit")).toBe("Ürün");
  });
  it("eşleşme yoksa ilk grubu açar", () => {
    expect(resolveActiveKey(groups, "/bilinmeyen")).toBe("Ürün");
  });
  it("grup yoksa boş döner", () => {
    expect(resolveActiveKey([], "/admin")).toBe("");
  });
});
