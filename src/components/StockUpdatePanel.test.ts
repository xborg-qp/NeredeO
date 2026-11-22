// Sade: Eşya stok panelinin açılır pencere ve artı/eksi davranışını doğrular.
// Teknik: Saf nextStockDelta ile adet farkı test edilir; bileşen kaynağı ve SSR çıktısı node ortamında incelenir.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StockUpdatePanel, { nextStockDelta } from "./StockUpdatePanel";

const source = readFileSync(new URL("./StockUpdatePanel.tsx", import.meta.url), "utf8");
const props = {
  action: (async () => {}) as (formData: FormData) => Promise<void>,
  quantityAvailable: 4,
  quantityTotal: 6,
  submitLabel: "Onaya Gönder",
};

describe("stok güncelleme paneli", () => {
  it("artı ve eksi adet farkını değiştirir", () => {
    expect(nextStockDelta(1, 1)).toBe(2);
    expect(nextStockDelta(1, -1)).toBe(0);
    expect(nextStockDelta(0, -2)).toBe(-2);
  });

  it("istemci bileşeni aç/kapat ve action bağlamasını içerir", () => {
    expect(source).toContain('"use client"');
    expect(source).toContain("useState");
    expect(source).toContain("setOpen(true)");
    expect(source).toContain("setOpen(false)");
    expect(source).toContain("nextStockDelta");
    expect(source).toContain('name="delta"');
    expect(source).toContain("action={action}");
    expect(source).toContain("bg-black/30");
    expect(source).toContain("Stok güncelle");
    expect(source).toContain("Kapat");
    expect(source).not.toContain("#stok-guncelle");
  });

  it("kapalı durumda sadece bağlantıyı prerender eder", () => {
    const html = renderToStaticMarkup(createElement(StockUpdatePanel, props));

    expect(html).toContain("Stok güncelle →");
    expect(html).toContain('type="button"');
    expect(html).not.toContain("Mevcut adet");
  });
});
