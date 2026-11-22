// Sade: Yüklenen resmi tek güvenli yerden diske yazar; içerik imzası doğrulanmayan dosya kabul edilmez.
// Teknik: önce boyut sınırı ve imza kontrolü; uzantı dosya adına/MIME'e değil imzaya göre seçilir; ad = zaman + 4 rastgele bayt; hedef klasör getUploadsDir(); dönen yol ham /uploads/... biçiminde (basePath sunumda eklenir).
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import {
  extensionForImageFormat,
  MAX_IMAGE_UPLOAD_BYTES,
  validateImageBytes,
  type ImageValidation,
} from "@/lib/imageFormats";
import { getUploadsDir } from "@/lib/upload";

export type SaveImageResult =
  | { ok: true; imagePath: string }
  | { ok: false; reason: Extract<ImageValidation, { ok: false }>["reason"] };

/**
 * Tek güvenli yazma noktası: içerik imzası doğrulanmadan hiçbir dosya diske yazılmaz.
 * Uzantı client tarafından gelen dosya adına/MIME'ine göre değil, imzaya göre seçilir.
 * Dönen yol daima ham "/uploads/..." biçimindedir (basePath sunumda eklenir).
 */
export async function saveUploadedImage(
  file: File | null | undefined
): Promise<SaveImageResult | null> {
  if (!file) return null;
  if (file.size === 0) return { ok: false, reason: "empty" };
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return { ok: false, reason: "too_large" };

  const bytes = Buffer.from(await file.arrayBuffer());
  const validation = validateImageBytes(bytes);
  if (!validation.ok) return { ok: false, reason: validation.reason };

  const ext = extensionForImageFormat(validation.format);
  const name = `${Date.now()}-${randomBytes(4).toString("hex")}${ext}`;
  const uploadDir = getUploadsDir();
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, name), bytes);

  return { ok: true, imagePath: `/uploads/${name}` };
}
