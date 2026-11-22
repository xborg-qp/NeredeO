// Sade: Oturumu (giriş kimliğini) veritabanında tutar; tarayıcıdaki anahtarın geri okunamaz haliyle eşleştirir.
// Teknik: 32 bayt rastgele token base64url; SHA-256 özeti DB'ye, ham token yalnızca çereze yazılır; 12 saat geçerlilik; çıkışta deleteMany; aktif sorgusu expiresAt > şu an ve user.isActive.
import { createHash, randomBytes } from "crypto";
import { PrismaClient, type Session, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CreatedSession = { token: string; tokenHash: string; expiresAt: Date };

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: number,
  client: PrismaClient = prisma,
  ttlMs = 12 * 60 * 60 * 1000
): Promise<CreatedSession> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ttlMs);
  await client.session.create({ data: { userId, tokenHash, expiresAt } });
  return { token, tokenHash, expiresAt };
}

export async function findActiveSession(
  tokenHash: string,
  client: PrismaClient = prisma
): Promise<(Session & { user: User }) | null> {
  return client.session.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() }, user: { isActive: true } },
    include: { user: true },
  });
}

export async function deleteSession(tokenHash: string, client: PrismaClient = prisma): Promise<void> {
  await client.session.deleteMany({ where: { tokenHash } });
}
