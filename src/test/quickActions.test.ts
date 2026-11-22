// Sade: Hızlı stok ve arıza bildirimini korur.
// Teknik: Cihaz detayında USER arıza bildirimini kuyruğa gönderen action'a bağlar.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(path.join(process.cwd(), relative), "utf8");

describe("Faz 3 Adım 3 hızlı stok ve arıza bildirimi", () => {
  it.each([
    ["src/app/items/[id]/page.tsx", '"ITEM"'],
    ["src/app/consumables/[id]/page.tsx", '"CONSUMABLE"'],
  ])("%s hızlı stok formu ve sonuç mesajı sunar", (file, entity) => {
    const page = source(file);
    expect(page).toContain("adjustStockAction");
    expect(page).toContain(entity);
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
