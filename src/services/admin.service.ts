// Sade: Alanları, eşya durumlarını ve ana yönetici şifresini yönetir; pano için sayıları toplar.
// Teknik: slugifyKey Türkçe karakterleri sadeleştirip 40 karakterlik durum anahtarı üretir; createArea/createStatus ad çakışmasını önler; silmeden önce kullanımda olup olmadığını sayar; changeAdminPassword mevcut şifreyi doğrulayıp hem Setting hem bootstrap admin User kaydını günceller, hata kodunu action'a bırakır.
import { PrismaClient, type Area, type Status } from "@prisma/client";
import { ensureBootstrapAdmin, getStoredAdminPassword } from "@/lib/auth";
import { hashPassword, verifyStoredPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./errors";

export function slugifyKey(input: string): string {
  const map: Record<string, string> = {
    ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
    Ç: "c", Ğ: "g", İ: "i", I: "i", Ö: "o", Ş: "s", Ü: "u",
  };
  return input
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export async function listAreas(client: PrismaClient = prisma): Promise<Area[]> {
  return client.area.findMany({ orderBy: { name: "asc" } });
}

export async function createArea(name: string, description: string | null, client: PrismaClient = prisma): Promise<Area> {
  const trimmed = name.trim();
  if (!trimmed) throw new ServiceError("required");
  const exists = await client.area.findUnique({ where: { name: trimmed }, select: { id: true } });
  if (exists) throw new ServiceError("exists");
  return client.area.create({ data: { name: trimmed, description: description || null } });
}

export async function deleteArea(id: number, client: PrismaClient = prisma): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError("invalid");
  const area = await client.area.findUnique({ where: { id }, select: { id: true } });
  if (!area) throw new ServiceError("notfound");
  const [items, devices] = await Promise.all([
    client.item.count({ where: { areaId: id } }),
    client.device.count({ where: { areaId: id } }),
  ]);
  if (items > 0 || devices > 0) throw new ServiceError("inuse");
  await client.area.delete({ where: { id } });
}

export async function listStatuses(client: PrismaClient = prisma): Promise<Status[]> {
  return client.status.findMany({ orderBy: { label: "asc" } });
}

export async function createStatus(label: string, client: PrismaClient = prisma): Promise<Status> {
  const trimmed = label.trim();
  if (!trimmed) throw new ServiceError("required");
  const baseKey = slugifyKey(trimmed) || `durum_${Date.now()}`;
  const existing = await client.status.findUnique({ where: { key: baseKey }, select: { id: true } });
  const key = existing ? `${baseKey}_${Date.now().toString().slice(-4)}` : baseKey;
  return client.status.create({ data: { key, label: trimmed } });
}

export async function deleteStatus(id: number, client: PrismaClient = prisma): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError("invalid");
  const status = await client.status.findUnique({ where: { id } });
  if (!status) throw new ServiceError("notfound");
  const count = await client.item.count({ where: { status: status.key } });
  if (count > 0) throw new ServiceError("inuse");
  await client.status.delete({ where: { id } });
}

export async function getAdminDashboard(client: PrismaClient = prisma) {
  const [items, devices, consumables, areas, statuses, openIssues] = await Promise.all([
    client.item.count(),
    client.device.count(),
    client.consumable.count(),
    client.area.count(),
    client.status.count(),
    client.deviceIssue.count({ where: { status: "OPEN" } }),
  ]);
  return { items, devices, consumables, areas, statuses, openIssues };
}

/** Hata kodu döndürür; yönlendirme action adaptörünün işidir. */
export async function changeAdminPassword(
  current: string,
  nextPassword: string,
  confirm: string,
  client: PrismaClient = prisma
): Promise<string | null> {
  const expected = await getStoredAdminPassword(client);
  if (!verifyStoredPassword(current, expected).valid) return "current";
  if (nextPassword.length < 8) return "short";
  if (nextPassword !== confirm) return "match";

  const hashed = hashPassword(nextPassword);
  try {
    await client.setting.upsert({
      where: { key: "admin_password" },
      update: { value: hashed },
      create: { key: "admin_password", value: hashed },
    });
    const admin = await ensureBootstrapAdmin(client);
    await client.user.update({ where: { id: admin.id }, data: { passwordHash: hashed } });
  } catch {
    return "save";
  }
  return null;
}
