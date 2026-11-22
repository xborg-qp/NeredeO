// Sade: Hızlı stok ve arıza bildirimini korur.
// Teknik: Cihaz detayında USER arıza bildirimini kuyruğa gönderen action'a bağlar.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(path.join(process.cwd(), relative), "utf8");

describe("Faz 3 Adım 3 hızlı stok ve arıza bildirimi", () => {
  it("eşya detayı stok panelini ITEM action'ına bağlar", () => {
    const page = source("src/app/items/[id]/page.tsx");
    expect(page).toContain("StockUpdatePanel");
    expect(page).toContain('adjustStockAction.bind(null, "ITEM", item.id)');
    expect(page).toContain("submitLabel");
    expect(page).toContain("decisionMessage");
    expect(page).toContain("searchParams: Promise<");
    expect(page).not.toContain("Hızlı Stok Güncelleme");
    expect(page).not.toMatch(/<form action=/);
  });

  it("sarf detayı hızlı stok formu ve sonuç mesajı sunar", () => {
    const page = source("src/app/consumables/[id]/page.tsx");
    expect(page).toContain("adjustStockAction");
    expect(page).toContain('"CONSUMABLE"');
    expect(page).toContain("Hızlı Stok Güncelleme");
    expect(page).toContain('name="delta"');
    expect(page).toContain("submitLabel");
    expect(page).toContain("decisionMessage");
    expect(page).toContain("searchParams: Promise<");
    expect(page).toMatch(/<form action=/);
  });

  it("cihaz detayı USER için arıza bildirimini kuyruğa gönderir", () => {
    const page = source("src/app/devices/[id]/page.tsx");
    expect(page).toContain("getActor");
    expect(page).toContain("isProposalActor");
    expect(page).toContain("proposeIssueAction");
    expect(page).toContain("createDeviceIssueAction");
    expect(page).toContain("Arıza Bildir");
    expect(page).toContain("Arıza Ekle");
    expect(page).toContain("decisionMessage");
  });
});
