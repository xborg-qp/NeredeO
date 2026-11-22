// Sade: Kullanıcılar sayfasındaki rol rozetlerini ve öğrenci kullanım kartlarını doğrular.
// Teknik: next/navigation redirect REDIRECT hatası fırlatır; getActor, servisler ve action'lar taklit edilir, gerçek can korunur; sayfa bileşeni gerçekten çağrılıp React çıktısı JSON üzerinden incelenir; yeni DOM bağımlılığı eklenmez.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Actor = { id: number; role: string; displayName: string };
type UserRow = { id: number; role: string; displayName: string; accessCode: string | null; isActive: boolean };
type UsageRow = { id: number; displayName: string; okulNo: string | null; sinif: string | null; lastUsedAt: Date | null };

const { getActor, listUsers, listStudentUsage } = vi.hoisted(() => ({
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  listUsers: vi.fn(async (): Promise<UserRow[]> => []),
  listStudentUsage: vi.fn(async (): Promise<UsageRow[]> => []),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/link", () => ({
  default: (props: { href: string; children: unknown }) => props,
}));
vi.mock("@/app/actions", () => ({
  createUserAction: vi.fn(),
  deleteUserAction: vi.fn(),
  rotateAccessCodeAction: vi.fn(),
  updateUserAction: vi.fn(),
}));
vi.mock("@/services/authorization", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/authorization")>()),
  getActor,
}));
vi.mock("@/services/user.service", () => ({ listUsers }));
vi.mock("@/services/student-profile.service", () => ({ listStudentUsage }));

import UsersPage from "./page";

const superAdmin: Actor = { id: 1, role: "SUPER_ADMIN", displayName: "Selin Ak" };
const admin: Actor = { id: 2, role: "ADMIN", displayName: "Ahmet Yılmaz" };
const student: Actor = { id: 4, role: "USER", displayName: "Zeynep Kaya" };
const users: UserRow[] = [
  { id: 2, role: "USER", displayName: "Zeynep Kaya", accessCode: "NRD-1111-2222", isActive: true },
  { id: 3, role: "ADMIN", displayName: "Ahmet Yılmaz", accessCode: "NRD-3333-4444", isActive: true },
  { id: 1, role: "SUPER_ADMIN", displayName: "Selin Ak", accessCode: null, isActive: true },
];
const usage: UsageRow[] = [
  { id: 2, displayName: "Zeynep Kaya", okulNo: "1234", sinif: "9-A", lastUsedAt: new Date("2026-11-22T20:37:00Z") },
  { id: 4, displayName: "Mert Demir", okulNo: null, sinif: null, lastUsedAt: null },
];

async function render(params: { ok?: string; code?: string; error?: string } = {}) {
  const element = await UsersPage({ searchParams: Promise.resolve(params) });
  return JSON.stringify(element);
}

describe("kullanıcılar sayfası görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue(superAdmin);
    listUsers.mockResolvedValue(users);
    listStudentUsage.mockResolvedValue(usage);
  });

  it("öğrenci kullanımı tablo yerine kartlarla çizilir", async () => {
    const out = await render();
    const date = usage[0].lastUsedAt?.toLocaleString("tr-TR");

    expect(out).toContain("Zeynep Kaya");
    expect(out).toContain(`Okul No: 1234 · Sınıf: 9-A · Son: ${date}`);
    expect(out).toContain("rounded-lg border bg-white p-3");
    expect(out).toContain("font-semibold");
    expect(out).not.toContain("Son Kullanım");
  });

  it("eksik kullanım alanları tire basar, geçersiz tarih çıkmaz", async () => {
    const out = await render();

    expect(out).toContain("Okul No: — · Sınıf: — · Son: —");
    expect(out).not.toContain("Invalid Date");
  });

  it("kullanım boşsa tek kartta boş durum yazısı görünür", async () => {
    listStudentUsage.mockResolvedValue([]);

    const out = await render();

    expect(out).toContain("Henüz öğrenci kullanımı yok.");
    expect(out).not.toContain("Son Kullanım");
  });

  it("roller renkli rozetlerle ve Türkçe karşılıklarıyla görünür", async () => {
    const out = await render();

    expect(out).toContain('"text":"Görevli Öğrenci","tone":"blue"');
    expect(out).toContain('"text":"Görevli Öğretmen","tone":"green"');
    expect(out).toContain('"text":"Admin","tone":"gray"');
  });

  it("bilinmeyen rol gri rozet ve tire ile görünür", async () => {
    listUsers.mockResolvedValue([
      { id: 9, role: "BILINMEYEN", displayName: "Bilinmeyen", accessCode: null, isActive: true },
    ]);

    const out = await render();

    expect(out).toContain('"text":"-","tone":"gray"');
    expect(out).not.toContain('"tone":"blue"');
  });

  it("SUPER_ADMIN ADMIN seçeneğini görür, ADMIN görmez; kod mesajı basılır", async () => {
    const superOut = await render({ code: "NRD-1111-2222" });
    expect(superOut).toContain('"value":"ADMIN"');
    expect(superOut).toContain("Erişim kodu:");
    expect(superOut).toContain("NRD-1111-2222");

    getActor.mockResolvedValue(admin);
    const adminOut = await render();
    expect(adminOut).not.toContain('"value":"ADMIN"');
  });

  it("oturumsuz kullanıcı sayfayı açamaz ve servisler çağrılmaz", async () => {
    getActor.mockResolvedValue(null);

    await expect(UsersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/admin");
    expect(listUsers).not.toHaveBeenCalled();
    expect(listStudentUsage).not.toHaveBeenCalled();
  });

  it("USER rolü gerçek can kuralıyla sayfadan döndürülür", async () => {
    getActor.mockResolvedValue(student);

    await expect(UsersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/admin");
    expect(listUsers).not.toHaveBeenCalled();
    expect(listStudentUsage).not.toHaveBeenCalled();
  });
});
