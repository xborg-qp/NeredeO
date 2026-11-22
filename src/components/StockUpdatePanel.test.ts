// Sade: Eşya stok panelinin kapalı/açık görünümü, adet farkı ve klavye kararlarını doğrular.
// Teknik: Saf hesaplayıcılar doğrudan test edilir; Kapalı tetikleyici ve açık dialog renderToStaticMarkup ile gerçek HTML üzerinden incelenir.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StockUpdatePanel, {
  StockUpdatePanelDialog,
  dialogKeyAction,
  nextStockDelta,
  stockDeltaFromValue,
} from "./StockUpdatePanel";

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

  it("boş veya geçersiz alanı sıfır farkına çevirir", () => {
    expect(stockDeltaFromValue("2")).toBe(2);
    expect(stockDeltaFromValue("")).toBe(0);
    expect(stockDeltaFromValue("abc")).toBe(0);
  });

  it("Escape ve Tab uçları için doğru klavye kararını verir", () => {
    const first = { id: "first" };
    const last = { id: "last" };

    expect(dialogKeyAction("Escape", false, null, first, last)).toBe("close");
    expect(dialogKeyAction("Tab", false, last, first, last)).toBe("first");
    expect(dialogKeyAction("Tab", true, first, first, last)).toBe("last");
    expect(dialogKeyAction("Tab", false, first, first, last)).toBeNull();
    expect(dialogKeyAction("Enter", false, first, first, last)).toBeNull();
  });

  it("kapalı durumda yalnızca tetikleyiciyi prerender eder", () => {
    const html = renderToStaticMarkup(createElement(StockUpdatePanel, props));

    expect(html).toContain("Stok güncelle →");
    expect(html).toContain('type="button"');
    expect(html).not.toContain("Mevcut adet");
    expect(html).not.toContain('role="dialog"');
  });

  it("açık dialog gerçek formu ve klavye özelliklerini render eder", () => {
    const html = renderToStaticMarkup(
      createElement(StockUpdatePanelDialog, {
        ...props,
        delta: 1,
        onDeltaChange: () => {},
        onClose: () => {},
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Stok güncelle"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("bg-black/30");
    expect(html).toContain("Mevcut adet: 4 / 6");
    expect(html).toContain('name="delta"');
    expect(html).toContain('value="1"');
    expect(html).toContain('aria-label="Azalt"');
    expect(html).toContain('aria-label="Artır"');
    expect(html).toContain("Onaya Gönder");
    expect(html).toContain("Kapat");
    expect(html).not.toContain("#stok-guncelle");
  });

  it("sıfır farkta gönderim düğmesini devre dışı bırakır", () => {
    const html = renderToStaticMarkup(
      createElement(StockUpdatePanelDialog, {
        ...props,
        delta: 0,
        onDeltaChange: () => {},
        onClose: () => {},
      })
    );

    expect(html).toContain('disabled=""');
  });
});
