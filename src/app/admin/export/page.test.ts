// Sade: Excel seçim sayfasının süper admin kapısını ve dört hazır indirme bağlantısını doğrular.
// Teknik: redirect REDIRECT hatası fırlatır; getActor taklit edilir, gerçek can kullanılır; statik HTML incelenir.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getActor } = vi.hoisted(() => ({
  getActor: vi.fn(async () => null as { id: number; role: "SUPER_ADMIN" | "ADMIN" | "USER" } | null),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});
vi.mock("@/services/authorization", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/authorization")>()),
  getActor,
}));

import ExportPage from "./page";

async function render() {
  return renderToStaticMarkup(await ExportPage());
}

describe("Excel dışa aktarma seçim sayfası", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue({ id: 4, role: "SUPER_ADMIN" });
  });

  it("süper admin için dört kapsam bağlantısı ve açıklama gösterir", async () => {
    const html = await render();

    for (const kind of ["all", "items", "devices", "consumables"]) {
      expect(html).toContain(`href="/admin/export/download?kind=${kind}"`);
    }
    expect(html).toContain("Tüm Envanter");
    expect(html).toContain("Eşyalar");
    expect(html).toContain("Cihazlar");
    expect(html).toContain("Sarf Malzemeler");
    expect(html).toContain("Görseller dosyanın içine gömülür");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<select");
  });

  it("ADMIN ve USER erişiminde /admin'e yönlendirir", async () => {
    for (const role of ["ADMIN", "USER"] as const) {
      getActor.mockResolvedValueOnce({ id: 1, role });
      await expect(render()).rejects.toThrow("REDIRECT:/admin");
    }
  });

  it("oturumsuz erişimde /admin'e yönlendirir", async () => {
    getActor.mockResolvedValueOnce(null);
    await expect(render()).rejects.toThrow("REDIRECT:/admin");
  });
});
