// Sade: Öğrenci kullanım alanlarını ve öğrenci profili servisini doğrular.
// Teknik: createTestDb izole SQLite açar; şema alanlarının boş başlaması, yalnızca USER için zaman yazımı, rol kapısı, sıralı liste ve boşluk kırpma kuralları test edilir.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../test/testDb";
import { canOpenStudentProfile, getStudentProfile, listStudentUsage, saveStudentProfile, touchStudentUsage } from "./student-profile.service";

describe("öğrenci kullanım alanları", () => {
  let db: TestDb;

  beforeAll(() => {
    db = createTestDb();
  });

  afterAll(async () => {
    await db.close();
  });

  it("yeni USER kaydında son kullanım ve okul bilgileri boştur", async () => {
    const user = await db.client.user.create({ data: { role: "USER", displayName: "Öğrenci" } });

    expect(user.lastUsedAt).toBeNull();
    expect(user.okulNo).toBeNull();
    expect(user.sinif).toBeNull();
  });

  it("touchStudentUsage yalnızca USER için son kullanım zamanını yazar", async () => {
    const student = await db.client.user.create({ data: { role: "USER", displayName: "Öğrenci" } });
    const teacher = await db.client.user.create({ data: { role: "ADMIN", displayName: "Öğretmen" } });
    const admin = await db.client.user.create({ data: { role: "SUPER_ADMIN", displayName: "Ana Yönetici" } });

    await touchStudentUsage(student.id, db.client);
    await touchStudentUsage(teacher.id, db.client);
    await touchStudentUsage(admin.id, db.client);

    const rows = await db.client.user.findMany({ where: { id: { in: [student.id, teacher.id, admin.id] } } });
    expect(rows.find((row) => row.id === student.id)?.lastUsedAt).toBeInstanceOf(Date);
    expect(rows.find((row) => row.id === teacher.id)?.lastUsedAt).toBeNull();
    expect(rows.find((row) => row.id === admin.id)?.lastUsedAt).toBeNull();
  });

  it("touchStudentUsage zamanı şimdiye yakın yazar ve eski değeri ilerletir", async () => {
    const student = await db.client.user.create({ data: { role: "USER", displayName: "Öğrenci" } });
    const before = Date.now();

    await touchStudentUsage(student.id, db.client);
    const first = (await db.client.user.findUniqueOrThrow({ where: { id: student.id } })).lastUsedAt;
    expect(first).toBeInstanceOf(Date);
    if (!first) throw new Error("Son kullanım zamanı yazılmadı");
    expect(first.getTime()).toBeGreaterThanOrEqual(before);
    expect(first.getTime()).toBeLessThanOrEqual(Date.now());

    const old = new Date("2020-01-01T00:00:00.000Z");
    await db.client.user.update({ where: { id: student.id }, data: { lastUsedAt: old } });
    await touchStudentUsage(student.id, db.client);
    const second = (await db.client.user.findUniqueOrThrow({ where: { id: student.id } })).lastUsedAt;
    if (!second) throw new Error("İkinci son kullanım zamanı yazılmadı");
    expect(second.getTime()).toBeGreaterThan(old.getTime());
  });

  it("canOpenStudentProfile yalnızca USER için açılır", () => {
    expect(canOpenStudentProfile({ role: "USER" })).toBe(true);
    expect(canOpenStudentProfile({ role: "ADMIN" })).toBe(false);
    expect(canOpenStudentProfile({ role: "SUPER_ADMIN" })).toBe(false);
    expect(canOpenStudentProfile(null)).toBe(false);
  });

  it("listStudentUsage yalnızca USER satırlarını son kullanıma göre azalan döndürür", async () => {
    const early = await db.client.user.create({ data: { role: "USER", displayName: "Erken", okulNo: "11", sinif: "9-A", lastUsedAt: new Date("2026-01-01T08:00:00.000Z") } });
    const late = await db.client.user.create({ data: { role: "USER", displayName: "Geç", lastUsedAt: new Date("2026-02-01T08:00:00.000Z") } });
    const teacher = await db.client.user.create({ data: { role: "ADMIN", displayName: "Öğretmen", lastUsedAt: new Date("2026-03-01T08:00:00.000Z") } });

    const rows = await listStudentUsage(db.client);
    const ids = rows.map((row) => row.id);

    expect(ids).toContain(late.id);
    expect(ids).toContain(early.id);
    expect(ids).not.toContain(teacher.id);
    expect(ids.indexOf(late.id)).toBeLessThan(ids.indexOf(early.id));
    expect(rows.find((row) => row.id === early.id)).toEqual({ id: early.id, displayName: "Erken", okulNo: "11", sinif: "9-A", lastUsedAt: new Date("2026-01-01T08:00:00.000Z") });
  });

  it("saveStudentProfile boşlukları kırpar ve boş değeri null yazar", async () => {
    const student = await db.client.user.create({ data: { role: "USER", displayName: "Öğrenci" } });

    await saveStudentProfile(student.id, { okulNo: "  123  ", sinif: " 9-A " }, db.client);
    expect(await getStudentProfile(student.id, db.client)).toEqual({ okulNo: "123", sinif: "9-A" });

    await saveStudentProfile(student.id, { okulNo: "   ", sinif: "" }, db.client);
    expect(await getStudentProfile(student.id, db.client)).toEqual({ okulNo: null, sinif: null });
  });

  it("getStudentProfile olmayan kullanıcı için null döner", async () => {
    expect(await getStudentProfile(999999, db.client)).toBeNull();
  });
});
