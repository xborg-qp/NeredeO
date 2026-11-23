// Sade: Rol bazlı üst menüyü ve rota kapısını korur.
// Teknik: USER Taleplerim/öneri linklerini, yönetici bekleyen talep sayısını görür; korumalı layout USER'ı yönlendirir.
import { existsSync, readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = (relative: string) => path.join(process.cwd(), relative);
const source = (relative: string) => readFileSync(root(relative), "utf8");
const exists = (relative: string) => existsSync(root(relative));

const ADMIN_ONLY_PAGES = ["/users", "/areas", "/statuses", "/settings", "/requests", "/audit"];
const PROPOSAL_FORMS = [
  "/items/new",
  "/items/[id]/edit",
  "/devices/new",
  "/devices/[id]/edit",
  "/consumables/new",
  "/consumables/[id]/edit",
];

describe("Faz 3 Adım 3 rol navigasyonu ve rota kapıları", () => {
  it("üst menü USER'a Taleplerim ve öneri linkleri, yöneticiye bekleyen talep sayısı gösterir", () => {
    const layout = source("src/app/layout.tsx");
    expect(layout).toContain('href="/requests"');
    expect(layout).toMatch(/\{\s*proposing\s*&&\s*<Link[^>]*href="\/requests"/);
    expect(layout).not.toMatch(/\{\s*actor\s*&&\s*<Link[^>]*href="\/requests"/);
    expect(layout).toContain("Taleplerim");
    expect(layout).toContain('href="/onay-paneli"');
    expect(layout).toContain("Onay Paneli");
    expect(layout).not.toContain("Onaya Gönder ·");
    expect(layout).not.toContain('href="/admin/items/new"');
    expect(layout).toContain("listPendingRequests");
    expect(layout).toContain("Bekleyen talep");
    expect(layout).toContain("logoutAction");
    for (const route of ["/admin/users", "/admin/requests", "/admin/audit", "/admin/areas", "/admin/statuses", "/admin/settings"]) {
      expect(layout).not.toContain(`href="${route}"`);
    }
  });

  it("korumalı admin layout USER'ı Taleplerim'e yönlendiren kapıyı kullanır", () => {
    const gate = source("src/app/admin/(protected)/layout.tsx");
    expect(gate).toContain("assertAdminAccess");
    expect(gate).toContain("getActor");
    const nav = source("src/app/admin/layout.tsx");
    expect(nav).toContain('"/admin/requests"');
    expect(nav).toContain('"/admin/audit"');
    expect(nav).toContain("admin:access");
    expect(nav).not.toContain("Onaya Gönder");
    expect(nav).toContain("groups.length > 0");
  });

  it.each(ADMIN_ONLY_PAGES)("%s yalnızca korumalı admin grubunda bulunur", (route) => {
    expect(exists(`src/app/admin/(protected)${route}/page.tsx`)).toBe(true);
    expect(exists(`src/app/admin${route}/page.tsx`)).toBe(false);
  });

  it.each(["/page.tsx", "/devices/page.tsx", "/consumables/page.tsx"])(
    "%s listesi de USER'a kapalıdır",
    (route) => {
      expect(exists(`src/app/admin/(protected)${route}`)).toBe(true);
      expect(exists(`src/app/admin${route}`)).toBe(false);
    }
  );

  it.each(PROPOSAL_FORMS)("%s formu USER için Onaya Gönder modunda açılır", (route) => {
    const page = source(`src/app/admin${route}/page.tsx`);
    expect(page).toContain("getActor");
    expect(page).toContain("isProposalActor");
    expect(page).toContain("submitLabel");
  });
});
