// Sade: Üç herkese açık listein sayfalama bağlantısını ve filtre formlarının bozulmadığını korur.
// Teknik: Kaynak dosyalar okunur; davranışsal doğrulama Task 6 HTTP smoke ile yapılır.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function source(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

const PAGES = [
  "src/app/page.tsx",
  "src/app/items/page.tsx",
  "src/app/devices/page.tsx",
];

describe("herkese açık liste sayfalarında sayfalama", () => {
  it.each(PAGES)("%s sayfalama yardımcılarını kullanıyor", (file) => {
    const text = source(file);
    expect(text).toContain("readPage");
    expect(text).toContain("paginate");
    expect(text).toContain("PaginationControls");
    expect(text).toContain("paged.items.map");
    expect(text).toContain("page?: string | string[]");
  });

  it.each(PAGES)("%s filtre formunda gizli sayfa alanı yok", (file) => {
    const text = source(file);
    expect(text).not.toContain('name="page"');
    expect(text).not.toContain('type="hidden"');
    expect(text).not.toMatch(/<form[^>]*\b(?:action|method|target)=/);
  });

  it("ana sayfa filtreli base ve form key'ini koruyor", () => {
    const text = source("src/app/page.tsx");
    expect(text).toContain('inventoryQuery({ q, kind, area, status })');
    expect(text).toContain('<form key={`q=${q}&kind=${kind}&area=${area}&status=${status}`}');
  });

  it("eşya ve cihaz sayfaları listFormKey ile filtreleri koruyor", () => {
    for (const file of [PAGES[1], PAGES[2]]) {
      expect(source(file)).toContain("listFormKey(filters)");
    }
  });
});
