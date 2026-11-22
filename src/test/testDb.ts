// Sade: Her test dosyasına ayrı, gerçek SQLite veritabanı açar.
// Teknik: createTestDb geçici klasör + prisma migrate deploy + PrismaClient döndürür; seed komutu child process ile çalıştırılır, close bağlantıyı ve klasörü temizler.
import { execFileSync } from "child_process";
import { mkdtempSync, rmSync } from "fs";
import os from "os";
import path from "path";
import { PrismaClient } from "@prisma/client";

export type TestDb = {
  client: PrismaClient;
  url: string;
  seed: (...args: string[]) => void;
  close: () => Promise<void>;
};

/** Her test dosyası için izole, gerçek SQLite veritabanı (mock yok). */
export function createTestDb(): TestDb {
  const dir = mkdtempSync(path.join(os.tmpdir(), "neredeo-service-"));
  const url = `file:${path.join(dir, "test.db")}`;
  const env = { ...process.env, DATABASE_URL: url };
  execFileSync("npx", ["prisma", "migrate", "deploy", "--schema", "prisma/schema.prisma"], {
    cwd: process.cwd(),
    env,
    stdio: "pipe",
  });
  const client = new PrismaClient({ datasources: { db: { url } } });

  return {
    client,
    url,
    seed: (...args: string[]) =>
      execFileSync(process.execPath, ["prisma/seed.js", ...args], { cwd: process.cwd(), env, stdio: "pipe" }),
    close: async () => {
      await client.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
