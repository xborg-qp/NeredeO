// Sade: Talep, onay ve denetim panellerini doğrular.
// Teknik: Giriş kapıları, iptal formu, karar notu, Türkçe sonuç mesajı, önizleme ve Next 16 async searchParams kullanımı.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(path.join(process.cwd(), relative), "utf8");

describe("Faz 3 Adım 3 talep, onay ve denetim panelleri", () => {
  it("/requests giriş yapmamış kullanıcıyı login'e yönlendirir ve kendi taleplerini listeler", () => {
    const page = source("src/app/requests/page.tsx");
    expect(page).toContain('redirect("/login")');
    expect(page).toContain("getActor");
    expect(page).toContain("listMyRequests");
    expect(page).toContain("requestSummary");
    expect(page).toContain("statusPresentation");
    expect(page).toContain("StatusBadge");
    expect(page).toContain("decisionMessage");
  });

  it("/requests PENDING taleplerde İptal Et formu, karar notu ve Türkçe sonuç mesajı gösterir", () => {
    const page = source("src/app/requests/page.tsx");
    expect(page).toContain("cancelRequestAction");
    expect(page).toContain("İptal Et");
    expect(page).toContain("PENDING");
    expect(page).toContain("Karar notu");
    expect(page).toContain("decisionMessage(success)");
    expect(page).toContain("decisionMessage(error)");
    expect(page).toMatch(/<form action=/);
  });

  it("/admin/requests yönetici kapısı, önizleme, özet ve onay/red formları sunar", () => {
    const page = source("src/app/admin/(protected)/requests/page.tsx");
    expect(page).toContain("assertAdminAccess");
    expect(page).toContain("listPendingRequests");
    expect(page).toContain("requestSummary");
    expect(page).toContain("uploadUrl");
    expect(page).toContain("<img");
    expect(page).toContain("approveRequestAction");
    expect(page).toContain("rejectRequestAction");
    expect(page).toContain("Onayla");
    expect(page).toContain("Reddet");
    expect(page).toContain("Red gerekçesi");
    expect(page).toContain("decisionMessage");
  });

  it("/admin/audit yönetici kapısı, filtreler ve onaylayan/öneren bilgilerini gösterir", () => {
    const page = source("src/app/admin/(protected)/audit/page.tsx");
    expect(page).toContain("assertAdminAccess");
    expect(page).toContain("listAuditRequests");
    expect(page).toContain("adminId");
    expect(page).toContain("submitterId");
    expect(page).toContain("entity");
    expect(page).toContain("status");
    expect(page).toContain("approvedBy");
    expect(page).toContain("createdBy");
    expect(page).toContain("requestSummary");
    expect(page).toContain("StatusBadge");
  });

  it("yeni paneller Next 16 async searchParams sözleşmesini kullanır", () => {
    for (const file of [
      "src/app/requests/page.tsx",
      "src/app/admin/(protected)/requests/page.tsx",
      "src/app/admin/(protected)/audit/page.tsx",
    ]) {
      const page = source(file);
      expect(page).toContain("searchParams: Promise<");
      expect(page).toContain("await searchParams");
    }
  });
});
