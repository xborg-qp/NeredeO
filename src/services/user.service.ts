// Sade: Görevli hesaplarını yönetir ve giriş kodlarını doğrular; kod üretimi, rol kontrolleri ve şifre kontrolü burada toplanır.
// Teknik: NRD-XXXX-XXXX kodu 8 rastgele bayttan üretilir (karışık karakterler); SUPER_ADMIN tüm kullanıcıları, ADMIN yalnızca USER'ı yönetir; giriş kodu yalnızca aktif ADMIN/USER için geçerli; düz metin şifre girişte hash'e yükseltilir.
import { randomBytes } from "crypto";
import { PrismaClient, type User } from "@prisma/client";
import { ensureBootstrapAdmin } from "@/lib/auth";
import { hashPassword, verifyStoredPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { canManageUser, requirePermission, type Actor, type Role } from "./authorization";
import { ServiceError } from "./errors";

export { ensureBootstrapAdmin, getStoredAdminPassword } from "@/lib/auth";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const AVATAR_COLORS = ["#3B82F6", "#8B5CF6", "#0EA5E9", "#F59E0B", "#10B981", "#EF4444"];

export type ManagedRole = Extract<Role, "ADMIN" | "USER">;

export function generateAccessCode(): string {
  const bytes = randomBytes(8);
  const block = (offset: number) =>
    Array.from(bytes.subarray(offset, offset + 4))
      .map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length])
      .join("");
  return `NRD-${block(0)}-${block(4)}`;
}

function avatarColorFor(displayName: string): string {
  let sum = 0;
  for (const char of displayName) sum += char.codePointAt(0) ?? 0;
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

async function uniqueAccessCode(client: PrismaClient): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateAccessCode();
    const exists = await client.user.findUnique({ where: { accessCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new ServiceError("CODE_TAKEN");
}

async function loadTarget(id: number, actor: Actor, client: PrismaClient): Promise<User> {
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError("invalid");
  const target = await client.user.findUnique({ where: { id } });
  if (!target) throw new ServiceError("notfound");
  if (!canManageUser(actor, target)) throw new ServiceError("FORBIDDEN");
  return target;
}

export async function createUser(
  actor: Actor,
  input: { displayName: string; role: ManagedRole },
  client: PrismaClient = prisma
): Promise<{ user: User; accessCode: string }> {
  requirePermission(actor, "user:manage");
  if (input.role !== "ADMIN" && input.role !== "USER") throw new ServiceError("FORBIDDEN");
  if (!canManageUser(actor, { id: -1, role: input.role })) throw new ServiceError("FORBIDDEN");
  const displayName = input.displayName.trim();
  if (!displayName) throw new ServiceError("required");

  const accessCode = await uniqueAccessCode(client);
  const user = await client.user.create({
    data: {
      role: input.role,
      displayName,
      accessCode,
      isActive: true,
      avatarColor: avatarColorFor(displayName),
    },
  });
  return { user, accessCode };
}

export async function listUsers(actor: Actor, client: PrismaClient = prisma): Promise<User[]> {
  requirePermission(actor, "user:manage");
  return client.user.findMany({
    where: actor.role === "SUPER_ADMIN" ? undefined : { role: "USER" },
    orderBy: [{ role: "asc" }, { displayName: "asc" }],
  });
}

export async function updateUser(
  actor: Actor,
  id: number,
  input: { displayName?: string; isActive?: boolean; role?: ManagedRole },
  client: PrismaClient = prisma
): Promise<User> {
  const target = await loadTarget(id, actor, client);
  if (input.role !== undefined) {
    if (actor.role !== "SUPER_ADMIN" || (input.role !== "ADMIN" && input.role !== "USER")) {
      throw new ServiceError("FORBIDDEN");
    }
  }
  if (input.isActive === false && target.id === actor.id) throw new ServiceError("self");
  const data: { displayName?: string; isActive?: boolean; role?: ManagedRole } = {};
  if (input.displayName !== undefined) {
    const displayName = input.displayName.trim();
    if (!displayName) throw new ServiceError("required");
    data.displayName = displayName;
  }
  if (input.isActive !== undefined) data.isActive = input.isActive;
  if (input.role !== undefined) data.role = input.role;
  return client.user.update({ where: { id }, data });
}

export async function deleteUser(actor: Actor, id: number, client: PrismaClient = prisma): Promise<void> {
  const target = await loadTarget(id, actor, client);
  if (target.id === actor.id) throw new ServiceError("self");
  await client.user.delete({ where: { id } });
}

export async function rotateAccessCode(actor: Actor, id: number, client: PrismaClient = prisma): Promise<string> {
  await loadTarget(id, actor, client);
  const accessCode = await uniqueAccessCode(client);
  await client.user.update({ where: { id }, data: { accessCode } });
  return accessCode;
}

export async function authenticateAccessCode(rawCode: string, client: PrismaClient = prisma): Promise<User | null> {
  const accessCode = rawCode.trim().toUpperCase();
  if (!accessCode) return null;
  return client.user.findFirst({
    where: { accessCode, isActive: true, role: { in: ["ADMIN", "USER"] } },
  });
}

export async function authenticateSuperAdminPassword(
  password: string,
  client: PrismaClient = prisma
): Promise<User | null> {
  await ensureBootstrapAdmin(client);
  const admin = await client.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true } });
  if (!admin?.passwordHash) return null;
  const result = verifyStoredPassword(password, admin.passwordHash);
  if (result.valid && result.needsRehash) {
    const passwordHash = hashPassword(password);
    await client.user.update({ where: { id: admin.id }, data: { passwordHash } });
    await client.setting.upsert({
      where: { key: "admin_password" },
      update: { value: passwordHash },
      create: { key: "admin_password", value: passwordHash },
    });
    return { ...admin, passwordHash };
  }
  return result.valid ? admin : null;
}
