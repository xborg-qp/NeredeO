// Sade: Kullanıcı ve oturum yönetimini doğrular.
// Teknik: Bootstrap idempotent, scrypt hash, eski kayıt backfill, erişim kodu üretimi/döndürme, ADMIN kısıtı ve oturum süresi.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "./authorization";
import { createTestDb, type TestDb } from "@/test/testDb";
import * as sessionService from "./session.service";
import * as userService from "./user.service";
import { changeAdminPassword } from "./admin.service";

const PASSWORD = "GucluBirSifre123";
let db: TestDb;
let originalPassword: string | undefined;

beforeAll(() => {
  originalPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = PASSWORD;
  db = createTestDb();
  db.seed("--demo");
});

afterAll(async () => {
  await db.close();
  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
});

function actorOf(user: { id: number; role: string; displayName: string }): Actor {
  return { id: user.id, role: user.role as Actor["role"], displayName: user.displayName };
}

describe("bootstrap ve kullanıcı yönetimi", () => {
  it("bootstrap idempotenttir, scrypt hash üretir ve eski kayıtları backfill eder", async () => {
    const admin = await userService.ensureBootstrapAdmin(db.client);
    expect(admin.role).toBe("SUPER_ADMIN");
    expect(admin.displayName).toBe("Ana Yönetici");
    expect(admin.accessCode).toBeNull();
    expect(admin.passwordHash).toMatch(/^scrypt\$/);

    const again = await userService.ensureBootstrapAdmin(db.client);
    expect(again.id).toBe(admin.id);
    expect(await db.client.user.count({ where: { role: "SUPER_ADMIN" } })).toBe(1);

    const devices = await db.client.device.findMany();
    expect(devices.length).toBeGreaterThan(0);
    expect(devices.every((device) => device.createdById === admin.id)).toBe(true);
  });

  it("SUPER_ADMIN şifresiyle giriş yapar, yanlış şifre reddedilir", async () => {
    const admin = await userService.ensureBootstrapAdmin(db.client);
    expect((await userService.authenticateSuperAdminPassword(PASSWORD, db.client))?.id).toBe(admin.id);
    expect(await userService.authenticateSuperAdminPassword("yanlis", db.client)).toBeNull();
  });

  it("açık erişim kodu üretir, ADMIN yalnızca USER oluşturabilir", async () => {
    const superAdmin = actorOf(await userService.ensureBootstrapAdmin(db.client));
    const created = await userService.createUser(superAdmin, { displayName: "Ali", role: "ADMIN" }, db.client);
    expect(created.accessCode).toMatch(/^NRD-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(created.user.passwordHash).toBeNull();
    const stored = await db.client.user.findUniqueOrThrow({ where: { id: created.user.id } });
    expect(stored.accessCode).toBe(created.accessCode);

    const adminActor = actorOf(created.user);
    await expect(
      userService.createUser(adminActor, { displayName: "Başka Admin", role: "ADMIN" }, db.client)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      userService.createUser(
        adminActor,
        { displayName: "Super", role: "SUPER_ADMIN" as unknown as userService.ManagedRole },
        db.client
      )
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const ordinary = await userService.createUser(adminActor, { displayName: "Veli", role: "USER" }, db.client);
    expect(ordinary.user.role).toBe("USER");
    const listed = await userService.listUsers(adminActor, db.client);
    expect(listed.some((entry) => entry.id === ordinary.user.id)).toBe(true);
    expect(listed.every((entry) => entry.role === "USER")).toBe(true);
    expect(listed.some((entry) => entry.id === superAdmin.id)).toBe(false);
  });

  it("kod yenileme, pasife alma ve silme kuralları", async () => {
    const superAdmin = actorOf(await userService.ensureBootstrapAdmin(db.client));
    const created = await userService.createUser(superAdmin, { displayName: "Ayşe", role: "USER" }, db.client);
    const adminCreated = await userService.createUser(superAdmin, { displayName: "Deniz", role: "ADMIN" }, db.client);
    const adminActor = actorOf(adminCreated.user);

    expect((await userService.authenticateAccessCode(created.accessCode.toLowerCase(), db.client))?.id).toBe(
      created.user.id
    );
    const rotated = await userService.rotateAccessCode(superAdmin, created.user.id, db.client);
    expect(rotated).not.toBe(created.accessCode);
    expect(await userService.authenticateAccessCode(created.accessCode, db.client)).toBeNull();
    expect((await userService.authenticateAccessCode(rotated, db.client))?.id).toBe(created.user.id);

    await expect(userService.rotateAccessCode(adminActor, superAdmin.id, db.client)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(userService.deleteUser(adminActor, superAdmin.id, db.client)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await userService.updateUser(superAdmin, created.user.id, { isActive: false }, db.client);
    expect(await userService.authenticateAccessCode(rotated, db.client)).toBeNull();

    await userService.deleteUser(adminActor, created.user.id, db.client);
    expect(await db.client.user.findUnique({ where: { id: created.user.id } })).toBeNull();
  });

  it("aynı kullanıcıya birden fazla oturum açılabilir, süresi dolan/pasif oturum geçersizdir", async () => {
    const superAdmin = await userService.ensureBootstrapAdmin(db.client);
    const created = await userService.createUser(
      actorOf(superAdmin),
      { displayName: "Çoklu Oturum", role: "USER" },
      db.client
    );
    const first = await sessionService.createSession(created.user.id, db.client);
    const second = await sessionService.createSession(created.user.id, db.client);
    expect(first.token).not.toBe(second.token);
    expect(await db.client.session.count({ where: { userId: created.user.id } })).toBe(2);
    expect((await sessionService.findActiveSession(first.tokenHash, db.client))?.user.id).toBe(created.user.id);
    expect((await sessionService.findActiveSession(second.tokenHash, db.client))?.user.id).toBe(created.user.id);

    await db.client.session.update({
      where: { tokenHash: first.tokenHash },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await sessionService.findActiveSession(first.tokenHash, db.client)).toBeNull();

    await userService.updateUser(actorOf(superAdmin), created.user.id, { isActive: false }, db.client);
    expect(await sessionService.findActiveSession(second.tokenHash, db.client)).toBeNull();

    await sessionService.deleteSession(second.tokenHash, db.client);
    expect(await sessionService.findActiveSession(second.tokenHash, db.client)).toBeNull();
  });

  it("şifre değişikliği Setting ve SUPER_ADMIN hash'ini birlikte günceller", async () => {
    expect(await changeAdminPassword(PASSWORD, "YeniGucluSifre123", "YeniGucluSifre123", db.client)).toBeNull();
    const setting = await db.client.setting.findUniqueOrThrow({ where: { key: "admin_password" } });
    const admin = await db.client.user.findFirstOrThrow({ where: { role: "SUPER_ADMIN" } });
    expect(setting.value).toBe(admin.passwordHash);
    expect((await userService.authenticateSuperAdminPassword("YeniGucluSifre123", db.client))?.id).toBe(admin.id);
  });
});
