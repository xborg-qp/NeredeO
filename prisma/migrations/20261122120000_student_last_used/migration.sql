-- Sade: Öğrenci kullanım kaydı için üç boş alan ekler; mevcut satırlara dokunmaz.
-- Teknik: SQLite ALTER TABLE ile nullable DATETIME/TEXT kolonları eklenir; varsayılan değer yoktur, eski kayıtlar NULL kalır; dev.db'ye dokunulmaz.
ALTER TABLE "User" ADD COLUMN "lastUsedAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "okulNo" TEXT;
ALTER TABLE "User" ADD COLUMN "sinif" TEXT;
