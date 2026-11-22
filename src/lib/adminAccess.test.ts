// Sade: Öğrenci/öğretmen modu ayrımını korur.
// Teknik: isProposalActor yalnızca USER için true; submitLabel öneri modunda Onaya Gönder, diğerlerinde Kaydet/Güncelle döner.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/services/authorization";

const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { assertAdminAccess, isProposalActor, submitLabel } from "./adminAccess";

const admin: Actor = { id: 1, role: "ADMIN", displayName: "Ali" };
const superAdmin: Actor = { id: 2, role: "SUPER_ADMIN", displayName: "Ana" };
const user: Actor = { id: 3, role: "USER", displayName: "Veli" };

describe("admin rota kapısı ve öneri modu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([user, null])("yönetici olmayan (%s) admin alanından /requests'a yönlenir", (actor) => {
    expect(() => assertAdminAccess(actor)).toThrow("REDIRECT:/requests");
    expect(redirect).toHaveBeenCalledWith("/requests");
  });

  it.each([admin, superAdmin])("yönetici (%s) admin alanına girebilir", (actor) => {
    expect(() => assertAdminAccess(actor)).not.toThrow();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("USER öneri modundadır, yöneticiler doğrudan işlem modundadır", () => {
    expect(isProposalActor(user)).toBe(true);
    expect(isProposalActor(admin)).toBe(false);
    expect(isProposalActor(superAdmin)).toBe(false);
    expect(isProposalActor(null)).toBe(false);
  });

  it("buton metni öneri modunda Onaya Gönder, aksi halde Kaydet/Güncelle olur", () => {
    expect(submitLabel(user, false)).toBe("Onaya Gönder");
    expect(submitLabel(user, true)).toBe("Onaya Gönder");
    expect(submitLabel(admin, false)).toBe("Kaydet");
    expect(submitLabel(admin, true)).toBe("Güncelle");
    expect(submitLabel(superAdmin, false)).toBe("Kaydet");
  });
});
