// Sade: Onay Paneli sayfasının öğrenci akışını, üç kartı ve talep özetini doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir; next/navigation redirect REDIRECT hatası fırlatır; sayfa doğrudan çağrılıp renderToStaticMarkup ile incelenir.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const user = { id: 7, role: "USER", displayName: "Öğrenci" };
const admin = { id: 1, role: "ADMIN", displayName: "Öğretmen" };
const requests = [
  { id: 1, status: "PENDING" },
  { id: 2, status: "APPROVED" },
  { id: 3, status: "REJECTED" },
  { id: 4, status: "CANCELLED" },
];

const mocks = vi.hoisted(() => ({
  getActor: vi.fn(async () => user),
  listMyRequests: vi.fn(async () => requests),
}));
vi.mock("@/services/authorization", () => ({ getActor: mocks.getActor, can: vi.fn() }));
vi.mock("@/services/change-request.service", () => ({ listMyRequests: mocks.listMyRequests }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }) }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as ReactNode) };
});

import OnayPaneliPage from "./page";

describe("onay paneli", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActor.mockResolvedValue(user as never);
    mocks.listMyRequests.mockResolvedValue(requests as never);
  });

  it("öğrenci üç öneri kartını ve talep özetini görür", async () => {
    const html = renderToStaticMarkup(await OnayPaneliPage());
    expect(html).toContain("Onay Paneli");
    for (const href of ["/admin/items/new", "/admin/devices/new", "/admin/consumables/new"]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain("Bekliyor");
    expect(html).not.toContain("Bekleyen");
    expect(html).toContain("Onaylandı");
    expect(html).toContain("Reddedildi");
    expect(html).not.toContain("İptal");
    expect(html).toContain('href="/requests"');
  });

  it("giriş yoksa login'e yönlendirir", async () => {
    mocks.getActor.mockResolvedValueOnce(null as never);
    await expect(OnayPaneliPage()).rejects.toThrow("REDIRECT:/login");
  });

  it("öğrenci olmayan yönetim paneline yönlendirir", async () => {
    mocks.getActor.mockResolvedValueOnce(admin as never);
    await expect(OnayPaneliPage()).rejects.toThrow("REDIRECT:/admin");
  });

  it("talep yoksa bilgi metni gösterilir", async () => {
    mocks.listMyRequests.mockResolvedValueOnce([] as never);
    const html = renderToStaticMarkup(await OnayPaneliPage());
    expect(html).toContain("Henüz talebiniz yok.");
    expect(html).toContain('href="/requests"');
  });
});
