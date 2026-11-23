// Sade: Üç admin listesinin sayfalama bağlantısını ve erişim kapısının bozulmadığını korur.
// Teknik: Kaynak dosyalar okunur; davranışsal doğrulama Task 6 HTTP smoke ile yapılır.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function source(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

const PAGES = [
  "src/app/admin/(protected)/page.tsx",
  "src/app/admin/(protected)/devices/page.tsx",
  "src/app/admin/(protected)/consumables/page.tsx",
];

describe("admin liste sayfalarında sayfalama", () => {
  it.each(PAGES)("%s sayfalama yardımcılarını kullanıyor", (file) => {
    const text = source(file);
    expect(text).toContain("readPage");
    expect(text).toContain("paginate");
    expect(text).toContain("PaginationControls");
    expect(text).toContain("paged.items.map");
    expect(text).toContain("page?: string | string[]");
  });

  it.each(PAGES)("%s filtre/action formlarında gizli sayfa alanı yok", (file) => {
    const text = source(file);
    expect(text).not.toContain('name="page"');
    expect(text).not.toContain('type="hidden"');
    expect(text).not.toMatch(/\b(?:encType|method|target)\s*=/);
    expect(text).not.toMatch(/\baction=(?!\{)/);
  });

  it("admin eşya sayfası filtreli base ve form key'ini koruyor", () => {
    const text = source(PAGES[0]);
    expect(text).toContain("adminItemFormKey(filters)");
    expect(text).toContain("base={adminItemQuery(filters)}");
  });

  it("admin cihaz ve sarf sayfaları kendi rotalarını base olarak kullanıyor", () => {
    expect(source(PAGES[1])).toContain('base="/admin/devices"');
    expect(source(PAGES[2])).toContain('base="/admin/consumables"');
  });

  it("admin erişim kapısı değişmedi", () => {
    const layout = source("src/app/admin/layout.tsx");
    expect(layout).toContain("admin:access");
    expect(layout).toContain('redirect("/login")');
  });
});
