// Sade: Katkı rozetlerinin sayfalara bağlandığını korur.
// Teknik: Denetim ekranı iki görünüm ve filtreleri, kullanıcı sayfası kişiye göre katkı linklerini gösterir.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(path.join(process.cwd(), relative), "utf8");

describe("Faz 3 Adım 4 katkı rozetleri UI", () => {
  it.each(["src/app/page.tsx", "src/app/devices/page.tsx"])("%s liste kartında ekleyen rozeti gösterir", (file) => {
    const page = source(file);
    expect(page).toContain("ContributorBadge");
    expect(page).toContain("createdBy");
  });

  it.each([
    "src/app/items/[id]/page.tsx",
    "src/app/devices/[id]/page.tsx",
    "src/app/consumables/[id]/page.tsx",
  ])("%s detayında Ekleyen ve Onaylayan rozetleri bulunur", (file) => {
    const page = source(file);
    expect(page).toContain("ContributorBadge");
    expect(page).toContain('label="Ekleyen"');
    expect(page).toContain('label="Onaylayan"');
    expect(page).toContain("createdBy");
    expect(page).toContain("approvedBy");
  });

  it.each([
    "src/app/admin/(protected)/page.tsx",
    "src/app/admin/(protected)/devices/page.tsx",
    "src/app/admin/(protected)/consumables/page.tsx",
  ])("%s admin tablosunda ekleyen kolonu gösterir", (file) => {
    expect(source(file)).toContain("Ekleyen");
    expect(source(file)).toContain("createdBy");
  });
});

describe("Faz 3 Adım 4 denetim izlenebilirliği UI", () => {
  it("/admin/audit iki görünüm, yeni filtre adları ve katkı servisini kullanır", () => {
    const page = source("src/app/admin/(protected)/audit/page.tsx");
    expect(page).toContain("Onay / Red Talepleri Geçmişi");
    expect(page).toContain("Kişiye Göre Envanter Katkıları");
    expect(page).toContain("reviewerId");
    expect(page).toContain("requesterId");
    expect(page).toContain("CANCELLED");
    expect(page).toContain("listPersonContributions");
    expect(page).toContain("listUsers");
    expect(page).toContain("ContributorBadge");
  });

  it("/admin/users satırlarından kişinin katkılarına hızlı geçiş vardır", () => {
    const users = source("src/app/admin/(protected)/users/page.tsx");
    expect(users).toContain("/admin/audit?requesterId=");
    expect(users).toContain("Katkıları");
  });
});
