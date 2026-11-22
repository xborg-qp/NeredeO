// Sade: Öğrenci bilgileri sayfasının yalnızca USER'a açıldığını ve her zaman düzenlenebilir olduğunu doğrular.
// Teknik: next/navigation redirect ile REDIRECT hatası fırlatılır; getActor ve getStudentProfile taklit edilir, canOpenStudentProfile gerçek kural korunur; dolu profilde formun açılması regresyon pinidir.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Actor = { id: number; role: string; displayName: string };

const { getActor, getStudentProfile } = vi.hoisted(() => ({
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  getStudentProfile: vi.fn(
    async (): Promise<{ okulNo: string | null; sinif: string | null }> => ({ okulNo: null, sinif: null })
  ),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ has: () => true })) }));
vi.mock("@/services/authorization", () => ({ getActor }));
vi.mock("@/services/student-profile.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/student-profile.service")>()),
  getStudentProfile,
}));
vi.mock("@/app/actions/student-profile.actions", () => ({ saveStudentProfileAction: vi.fn() }));

import StudentProfilePage from "./page";

describe("öğrenci bilgileri sayfası", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue({ id: 2, role: "USER", displayName: "Öğrenci" });
    getStudentProfile.mockResolvedValue({ okulNo: null, sinif: null });
  });

  it("USER dolu profille de formu açar ve bilgileri düzeltebilir", async () => {
    getStudentProfile.mockResolvedValue({ okulNo: "123", sinif: "9-A" });

    const element = await StudentProfilePage();

    expect(getStudentProfile).toHaveBeenCalledWith(2);
    const out = JSON.stringify(element);
    expect(out).toContain("Kaydet ve Devam Et");
    expect(out).toContain("Okul numaranızı ve sınıfınızı girin. İkisi de isteğe bağlı.");
    expect(out.match(/\(isteğe bağlı\)/g)?.length).toBe(2);
    expect(out).toContain("rounded-lg border bg-white p-6 shadow-sm");
    expect(out).toContain("grid gap-4 sm:grid-cols-2");
    expect(out).toContain("bg-green-600");
    expect(out).not.toContain("Örn. 1234");
    expect(out).not.toContain("Örn. 9-A");
    expect(out).not.toContain('"placeholder"');
    expect(out).not.toContain("bg-blue-700");
    expect(out).toContain('"defaultValue":"123"');
    expect(out).toContain('"defaultValue":"9-A"');
  });

  it("ADMIN sayfayı açamaz, taleplerine yönlendirilir", async () => {
    getActor.mockResolvedValue({ id: 3, role: "ADMIN", displayName: "Öğretmen" });

    await expect(StudentProfilePage()).rejects.toThrow("REDIRECT:/requests");
    expect(getStudentProfile).not.toHaveBeenCalled();
  });

  it("giriş yapmamış kullanıcı taleplere yönlendirilir", async () => {
    getActor.mockResolvedValue(null);

    await expect(StudentProfilePage()).rejects.toThrow("REDIRECT:/requests");
    expect(getStudentProfile).not.toHaveBeenCalled();
  });
});
