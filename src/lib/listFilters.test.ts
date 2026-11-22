// Sade: Liste filtrelerinden üretilen çiplerin, URL'lerin ve form key'inin doğruluğunu kontrol eder.
// Teknik: Saf yardımcı doğrudan çağrılır; beklenen etiketler ve kodlanmış bağlantılar sabit değerlerle pinlenir.
import { describe, expect, it } from "vitest";
import { listChips, listFormKey, listQuery, readListFilters } from "./listFilters";

const values = { q: "matkap & havya", type: "COMPUTER", area: "Robotik Atölyesi" };

describe("liste filtresi yardımcısı", () => {
  it("okunabilir çipler ve kendi parametresini kaldıran bağlantılar üretir", () => {
    const chips = listChips("/devices", values);
    expect(chips.map((c) => c.label)).toEqual([
      "Arama: matkap & havya", "Tür: Bilgisayar", "Alan: Robotik Atölyesi",
    ]);
    expect(chips[0].href).toBe("/devices?type=COMPUTER&area=Robotik+At%C3%B6lyesi");
    expect(chips[1].href).toBe("/devices?q=matkap+%26+havya&area=Robotik+At%C3%B6lyesi");
    expect(chips[2].href).toBe("/devices?q=matkap+%26+havya&type=COMPUTER");
  });

  it("boş filtrelerde yol ve key üretir", () => {
    expect(listQuery("/items", { q: "", type: "", area: "" })).toBe("/items");
    expect(listFormKey({ q: "", type: "", area: "Robotik Atölyesi" })).toBe("q=&type=&area=Robotik Atölyesi");
  });

  it("params yoksa boş değerler okur", () => {
    expect(readListFilters({})).toEqual({ q: "", type: "", area: "" });
  });
});
