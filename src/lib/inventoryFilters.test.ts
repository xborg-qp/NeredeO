// Sade: Envanter filtre çiplerinin etiketlerini ve bağlantılarını doğrular.
// Teknik: Saf yardımcı doğrudan çağrılır; bir filtre kaldırılınca diğerlerinin korunduğu URL çıktısı üzerinden pinlenir; DOM bağımlılığı yok.
import { describe, expect, it } from "vitest";
import { inventoryChips, inventoryQuery, type InventoryFilterValues } from "./inventoryFilters";

describe("envanter filtre çipleri", () => {
  it("dolu filtrelerden çipler üretir", () => {
    expect(inventoryChips({ q: "masa", kind: "device", area: "", status: "arizali" }))
      .toEqual([
        { key: "q", label: "Arama: masa", href: "/?kind=device&status=arizali" },
        { key: "kind", label: "Cihaz", href: "/?q=masa&status=arizali" },
        { key: "status", label: "Arızalı / Sorunlu", href: "/?q=masa&kind=device" },
      ]);
  });

  it("bir filtreyi kaldırınca diğerleri korunur", () => {
    expect(inventoryQuery({ q: "masa", kind: "device", area: "", status: "arizali" }, "kind"))
      .toBe("/?q=masa&status=arizali");
  });

  it("alan çipi ham adı, bilinmeyen değerler ham kodu kullanır", () => {
    expect(inventoryChips({ q: "", kind: "bilinmeyen", area: "Sınıf 1", status: "ozel" }))
      .toEqual([
        { key: "kind", label: "bilinmeyen", href: "/?area=S%C4%B1n%C4%B1f+1&status=ozel" },
        { key: "area", label: "Sınıf 1", href: "/?kind=bilinmeyen&status=ozel" },
        { key: "status", label: "ozel", href: "/?kind=bilinmeyen&area=S%C4%B1n%C4%B1f+1" },
      ]);
  });

  it("filtre yoksa kök adres ve boş çip listesi döner", () => {
    const empty: InventoryFilterValues = { q: "", kind: "", area: "", status: "" };
    expect(inventoryQuery(empty)).toBe("/");
    expect(inventoryChips(empty)).toEqual([]);
  });
});
