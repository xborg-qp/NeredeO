// Sade: Sayfalama kontrollerinin sayfa bilgisi, aralık metni ve bağlantılarını korur.
// Teknik: Sunucu bileşeni gerçek markup'a çizilir; beklenen metinler elle yazılmıştır.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PaginationControls from "../components/PaginationControls";

describe("sayfalama kontrolleri", () => {
  it("filtreleri koruyan Önceki/Sonraki bağlantıları çizer", () => {
    const html = renderToStaticMarkup(
      <PaginationControls
        base="/items?q=matkap"
        result={{ page: 2, pageCount: 5, total: 220, start: 51, end: 100, hasPrev: true, hasNext: true }}
      />
    );
    expect(html).toContain("Sayfa 2 / 5");
    expect(html).toContain("220 kayıttan 51-100 arası gösteriliyor");
    expect(html).toMatch(/href="\/items\?q=matkap(?:&amp;|&)page=1"/);
    expect(html).toMatch(/href="\/items\?q=matkap(?:&amp;|&)page=3"/);
    expect(html).toContain("Önceki");
    expect(html).toContain("Sonraki");
  });

  it("tek sayfada ve boş listede hiçbir şey çizmez", () => {
    expect(renderToStaticMarkup(
      <PaginationControls base="/admin" result={{ page: 1, pageCount: 1, total: 3, start: 1, end: 3, hasPrev: false, hasNext: false }} />
    )).toBe("");
    expect(renderToStaticMarkup(
      <PaginationControls base="/admin" result={{ page: 1, pageCount: 1, total: 0, start: 0, end: 0, hasPrev: false, hasNext: false }} />
    )).toBe("");
  });
});
