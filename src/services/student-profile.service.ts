// Sade: Öğrencinin son kullanım zamanını ve isteğe bağlı okul bilgisini yönetir.
// Teknik: USER rolü dışına yazmaz; touchStudentUsage girişte şimdiyi yazar, listStudentUsage yalnızca USER satırlarını lastUsedAt azalan döndürür; saveStudentProfile alanları kırpar, boş string'i null yapar; client parametresi testlerde izole SQLite alır, varsayılan prisma'dır.
import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type StudentUsageRow = {
  id: number;
  displayName: string;
  okulNo: string | null;
  sinif: string | null;
  lastUsedAt: Date | null;
};

export function canOpenStudentProfile(actor: { role: string } | null): boolean {
  return actor?.role === "USER";
}

export async function touchStudentUsage(userId: number, client: PrismaClient = prisma): Promise<void> {
  const user = await client.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== "USER") return;
  await client.user.update({ where: { id: userId }, data: { lastUsedAt: new Date() } });
}

export async function getStudentProfile(
  userId: number,
  client: PrismaClient = prisma
): Promise<{ okulNo: string | null; sinif: string | null } | null> {
  return client.user.findUnique({
    where: { id: userId },
    select: { okulNo: true, sinif: true },
  });
}

export async function saveStudentProfile(
  userId: number,
  input: { okulNo?: string | null; sinif?: string | null },
  client: PrismaClient = prisma
): Promise<void> {
  const clean = (value: string | null | undefined) => {
    const trimmed = value?.trim() ?? "";
    return trimmed || null;
  };
  await client.user.update({
    where: { id: userId },
    data: { okulNo: clean(input.okulNo), sinif: clean(input.sinif) },
  });
}

export async function listStudentUsage(client: PrismaClient = prisma): Promise<StudentUsageRow[]> {
  return client.user.findMany({
    where: { role: "USER" },
    orderBy: [{ lastUsedAt: "desc" }, { id: "asc" }],
    select: { id: true, displayName: true, okulNo: true, sinif: true, lastUsedAt: true },
  });
}
