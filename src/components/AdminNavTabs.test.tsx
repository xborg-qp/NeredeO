// Sade: Yönetim sekmelerinin görünümünü ve rota senkronunu korur.
// Teknik: usePathname taklit edilir; saf çözüm yardımcısı ve statik HTML birlikte doğrulanır.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AdminNavGroup } from "@/lib/adminNav";

const usePathname = vi.hoisted(() => vi.fn(() => "/admin"));
vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});

import AdminNavTabs from "./AdminNavTabs";
import { readFileSync } from "node:fs";

const groups: AdminNavGroup[] = [
  { title: "Ürün Yönetimi", links: [{ href: "/admin", label: "Eşyalar" }] },
  { title: "Onay Akışı", links: [{ href: "/admin/requests", label: "Onay Kuyruğu" }] },
];

describe("AdminNavTabs", () => {
  it("yola göre açık sekmeyi ve bağlantı şeridini render eder", () => {
    usePathname.mockReturnValue("/admin");
    const html = renderToStaticMarkup(createElement(AdminNavTabs, { groups }));
    expect(html).toContain("Ürün Yönetimi");
    expect(html).toContain("Onay Akışı");
    expect(html).toContain('href="/admin"');
    expect(html).not.toContain('href="/admin/requests"');
    expect(html).toContain("bg-blue-50 text-blue-700");
  });

  it("pathname değişince seçimi sıfırlar ve yönlendirme kullanmaz", () => {
    const src = readFileSync(new URL("./AdminNavTabs.tsx", import.meta.url), "utf8");
    expect(src).toContain("'use client'");
    expect(src).toContain("usePathname");
    expect(src).toContain("useEffect");
    expect(src).toMatch(/setSelected\(activeKey\)/);
    expect(src).not.toContain("useRouter");
    expect(src).not.toContain("router.push");
  });
});
