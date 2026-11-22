// Sade: Öğrenci bilgilerini kaydeden action'ın yetki kapısını ve tarayıcı anahtarını doğrular.
// Teknik: next/headers çerez deposu, next/navigation redirect, getActor ve saveStudentProfile taklit edilir; canOpenStudentProfile gerçek kural korunur; USER kaydedip anahtarı yazar, ADMIN/anonim yönlendirilir ve yazmaz.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Actor = { id: number; role: string; displayName: string };

const { redirect, getActor, saveStudentProfile, cookieStore } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  saveStudentProfile: vi.fn(async () => {}),
  cookieStore: { set: vi.fn(), has: vi.fn(() => false) },
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => cookieStore) }));
vi.mock("@/services/authorization", () => ({ getActor }));
vi.mock("@/services/student-profile.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/student-profile.service")>()),
  saveStudentProfile,
}));
vi.mock("./_shared", () => ({
  strOrNull: (formData: FormData, key: string) => String(formData.get(key) ?? "").trim() || null,
}));

import { saveStudentProfileAction } from "./student-profile.actions";

function profileForm() {
  const formData = new FormData();
  formData.set("okulNo", " 123 ");
  formData.set("sinif", " 9-A ");
  return formData;
}

describe("öğrenci profili kaydetme action'ı", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue({ id: 2, role: "USER", displayName: "Öğrenci" });
  });

  it("USER alanları kaydeder, çerez anahtarını yazar ve taleplere döner", async () => {
    await expect(saveStudentProfileAction(profileForm())).rejects.toThrow("REDIRECT:/requests");

    expect(saveStudentProfile).toHaveBeenCalledWith(2, { okulNo: "123", sinif: "9-A" });
    expect(cookieStore.set).toHaveBeenCalledWith(
      "neredeo_student_profile",
      "1",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 2592000 })
    );
  });

  it("ADMIN kaydetmez, anahtar yazmaz ve taleplere yönlendirilir", async () => {
    getActor.mockResolvedValue({ id: 3, role: "ADMIN", displayName: "Öğretmen" });

    await expect(saveStudentProfileAction(profileForm())).rejects.toThrow("REDIRECT:/requests");

    expect(saveStudentProfile).not.toHaveBeenCalled();
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("giriş yapmamış kullanıcı kaydetmez", async () => {
    getActor.mockResolvedValue(null);

    await expect(saveStudentProfileAction(profileForm())).rejects.toThrow("REDIRECT:/requests");

    expect(saveStudentProfile).not.toHaveBeenCalled();
    expect(cookieStore.set).not.toHaveBeenCalled();
  });
});
