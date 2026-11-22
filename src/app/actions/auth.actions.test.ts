// Sade: Girişte yalnızca öğrencinin son kullanım zamanının yazıldığını doğrular.
// Teknik: next/navigation, auth, authorization, user.service, student-profile.service ve _shared taklit edilir; redirect REDIRECT hatası fırlatarak yönlendirme yakalanır; iki senaryoda touchStudentUsage çağrısı karşılaştırılır.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Actor = { id: number; role: string; displayName: string };

const { redirect, getActor, createSessionCookie, clearSessionCookie, authenticateAccessCode, touchStudentUsage } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  createSessionCookie: vi.fn(async () => "token"),
  clearSessionCookie: vi.fn(async () => {}),
  authenticateAccessCode: vi.fn(async (): Promise<Actor> => ({ id: 2, role: "USER", displayName: "Öğrenci" })),
  touchStudentUsage: vi.fn(async () => {}),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth", () => ({ createSessionCookie, clearSessionCookie }));
vi.mock("@/services/authorization", () => ({ getActor }));
vi.mock("@/services/user.service", () => ({ authenticateAccessCode }));
vi.mock("@/services/student-profile.service", () => ({ touchStudentUsage }));
vi.mock("./_shared", () => ({
  str: (formData: FormData, key: string) => String(formData.get(key) ?? ""),
}));

import { accessCodeLoginAction } from "./auth.actions";

function loginForm() {
  const formData = new FormData();
  formData.set("accessCode", "NRD-TEST-0001");
  return formData;
}

describe("girişte öğrenci kullanım kaydı", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue(null);
  });

  it("USER girişinde son kullanım zamanını yazar", async () => {
    authenticateAccessCode.mockResolvedValueOnce({ id: 2, role: "USER", displayName: "Öğrenci" });

    await expect(accessCodeLoginAction(loginForm())).rejects.toThrow("REDIRECT:/requests");

    expect(touchStudentUsage).toHaveBeenCalledWith(2);
    expect(createSessionCookie).toHaveBeenCalledWith(2);
  });

  it("ADMIN girişinde son kullanım zamanını yazmaz", async () => {
    authenticateAccessCode.mockResolvedValueOnce({ id: 3, role: "ADMIN", displayName: "Öğretmen" });

    await expect(accessCodeLoginAction(loginForm())).rejects.toThrow("REDIRECT:/admin");

    expect(touchStudentUsage).not.toHaveBeenCalled();
    expect(createSessionCookie).toHaveBeenCalledWith(3);
  });
});
