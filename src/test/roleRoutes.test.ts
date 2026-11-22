// Sade: Rota ve giriş kapılarını korur.
// Teknik: /admin erişimi, login sekmeleri, form prop'ları, kullanıcı sayfası kod gösterimi ve ayarların SUPER_ADMIN'e özel olması.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function source(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("Faz 3 Adım 1 rota ve giriş kapıları", () => {
  it("/admin layout USER'ı admin:access izniyle engeller", () => {
    const layout = source("src/app/admin/layout.tsx");
    expect(layout).toContain("admin:access");
    expect(layout).toContain('redirect("/login")');
  });

  it("login iki ayrı action ile erişim kodu ve ana şifre sekmeleri sunar", () => {
    const panel = source("src/components/LoginPanel.tsx");
    expect(panel).toContain("accessCodeLoginAction");
    expect(panel).toContain("superAdminLoginAction");
    expect(panel).toContain("Erişim Kodu");
    expect(panel).toContain("Ana Yönetici");
  });

  it("function action formlarında React 19 yasak prop'ları yoktur", () => {
    const panel = source("src/components/LoginPanel.tsx");
    expect(panel).not.toMatch(/<form[^>]*\b(?:encType|method|target)\s*=/);
  });

  it("/admin/users kodu okunabilir gösterir, Yeni Kod Üret ve kullanıcı yönetimi sunar", () => {
    const page = source("src/app/admin/(protected)/users/page.tsx");
    expect(page).toContain("accessCode");
    expect(page).toContain("Yeni Kod Üret");
    expect(page).toContain("rotateAccessCodeAction");
    expect(page).toContain("createUserAction");
    expect(page).toContain("deleteUserAction");
    expect(page).toContain("user:manage");
    expect(page).not.toMatch(/<form[^>]*\b(?:encType|method|target)\s*=/);
    expect(source("src/app/admin/layout.tsx")).toContain('href: "/admin/users"');
  });

  it("/admin/settings yalnızca SUPER_ADMIN'e açıktır", () => {
    const settings = source("src/app/admin/(protected)/settings/page.tsx");
    expect(settings).toContain("super:manage");
    expect(settings).toContain('redirect("/admin")');
  });
});
