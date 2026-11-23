// Sade: Sayfa numarası, dilimleme ve sayfalama bağlantılarının sınır davranışını korur.
// Teknik: Saf yardımcı doğrudan çağrılır; beklenen değerler elle yazılmış sabitlerdir.
import { describe, expect, it } from "vitest";
import { PAGE_SIZE, paginate, pageHref, readPage } from "./pagination";

describe("sayfalama yardımcısı", () => {
  it("sayfa değerini güvenli aralığa çeker", () => {
    expect(PAGE_SIZE).toBe(50);
    expect(readPage(undefined, 7)).toBe(1);
    expect(readPage("3", 7)).toBe(3);
    expect(readPage("0", 7)).toBe(1);
    expect(readPage("-4", 7)).toBe(1);
    expect(readPage("abc", 7)).toBe(1);
    expect(readPage("999", 7)).toBe(7);
    expect(readPage(["2", "3"], 7)).toBe(3);
    expect(readPage([], 7)).toBe(1);
    expect(readPage("3", 0)).toBe(1);
  });

  it("120 kaydı 50'şerlik sayfalara böler", () => {
    const rows = Array.from({ length: 120 }, (_, i) => i);
    expect(paginate(rows, 1)).toEqual({
      items: rows.slice(0, 50), page: 1, pageCount: 3, total: 120,
      start: 1, end: 50, hasPrev: false, hasNext: true,
    });
    expect(paginate(rows, 3).items).toEqual(rows.slice(100, 120));
    expect(paginate(rows, 3).hasNext).toBe(false);
  });

  it("boş listede tek sayfa ve sıfır aralık üretir", () => {
    expect(paginate([], 4)).toEqual({
      items: [], page: 1, pageCount: 1, total: 0,
      start: 0, end: 0, hasPrev: false, hasNext: false,
    });
  });

  it("filtre parametrelerini koruyarak sayfa bağlantısı üretir", () => {
    expect(pageHref("/items?q=matkap&area=Robotik", 2)).toBe("/items?q=matkap&area=Robotik&page=2");
    expect(pageHref("/devices?page=9", 3)).toBe("/devices?page=3");
    expect(pageHref("/admin", 2)).toBe("/admin?page=2");
  });
});
