// Sade: Giriş işlemini yönetir; ilk yöneticiyi kurar, girişte çerezi (tarayıcının sakladığı küçük kimlik kartını) koyar ve siler.
// Teknik: ADMIN_PASSWORD önce Setting tablosuna hash olarak yazılır; oturum 12 saat, çerez httpOnly/sameSite=lax, üretimde secure; roller SUPER_ADMIN/ADMIN/USER'dır.
// Dikkat: secure yalnızca NEREDEO_SECURE_COOKIES=1 ise açılır; düz HTTP LAN'da 0 bırakılır, HTTPS'e geçilince 1 yapılır.
import { cookies } from "next/headers";
import { PrismaClient, type User } from "@prisma/client";
import { prisma } from "./prisma";
import { hashPassword, isPasswordHash } from "./password";
import { ServiceError } from "@/services/errors";
import * as sessionService from "@/services/session.service";
import type { Actor, Role } from "@/services/authorization";

const COOKIE_NAME = "neredeo_admin";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const VALID_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "USER"];

export async function getStoredAdminPassword(client: PrismaClient = prisma): Promise<string | undefined> {
  const setting = await client.setting.findUnique({ where: { key: "admin_password" } });
  return setting?.value ?? process.env.ADMIN_PASSWORD;
}

async function backfillCreatorIds(client: PrismaClient, userId: number): Promise<void> {
  await client.item.updateMany({ where: { createdById: null }, data: { createdById: userId } });
  await client.device.updateMany({ where: { createdById: null }, data: { createdById: userId } });
  await client.consumable.updateMany({ where: { createdById: null }, data: { createdById: userId } });
  await client.deviceIssue.updateMany({ where: { createdById: null }, data: { createdById: userId } });
}

/** Setting.admin_password veya .env ADMIN_PASSWORD'den tek SUPER_ADMIN hesabını idempotent kurar. */
export async function ensureBootstrapAdmin(client: PrismaClient = prisma): Promise<User> {
  const stored = await getStoredAdminPassword(client);
  if (!stored) throw new ServiceError("NO_ADMIN_PASSWORD");

  const passwordHash = isPasswordHash(stored) ? stored : hashPassword(stored);
  if (!isPasswordHash(stored)) {
    await client.setting.upsert({
      where: { key: "admin_password" },
      update: { value: passwordHash },
      create: { key: "admin_password", value: passwordHash },
    });
  }

  let admin = await client.user.findFirst({ where: { role: "SUPER_ADMIN" }, orderBy: { id: "asc" } });
  if (!admin) {
    admin = await client.user.create({
      data: {
        role: "SUPER_ADMIN",
        displayName: "Ana Yönetici",
        passwordHash,
        avatarColor: "#1D4ED8",
      },
    });
  } else if (!admin.passwordHash) {
    admin = await client.user.update({ where: { id: admin.id }, data: { passwordHash } });
  }

  await backfillCreatorIds(client, admin.id);
  return admin;
}

export async function createSessionCookie(userId: number): Promise<string> {
  const { token } = await sessionService.createSession(userId, prisma, SESSION_TTL_MS);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NEREDEO_SECURE_COOKIES === "1",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return token;
}

export async function getActor(): Promise<Actor | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await sessionService.findActiveSession(sessionService.hashSessionToken(token));
  if (!session) return null;
  if (!VALID_ROLES.includes(session.user.role as Role)) return null;
  return {
    id: session.user.id,
    role: session.user.role as Role,
    displayName: session.user.displayName,
  };
}

export async function isAdmin(): Promise<boolean> {
  const actor = await getActor();
  return actor?.role === "ADMIN" || actor?.role === "SUPER_ADMIN";
}

export async function isSuperAdmin(): Promise<boolean> {
  return (await getActor())?.role === "SUPER_ADMIN";
}

export async function clearSessionCookie(): Promise<void> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (token) await sessionService.deleteSession(sessionService.hashSessionToken(token));
  (await cookies()).delete(COOKIE_NAME);
}
