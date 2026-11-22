// Sade: Veritabanına (kalıcı deftere) giden tek kapı; her yer aynı bağlantıyı kullanır.
// Teknik: PrismaClient globalThis üzerinden tekil tutulur (kod yenilenince çoğalmasın diye); geliştirme modunda error/warn günlükleri açılır.
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
