// Sade: Yüklenen dosyaların nereye yazılacağını ve silineceğini belirler; güvenli olmayan yolları reddeder.
// Teknik: klasör sırası NEREDEO_UPLOADS_DIR → NEREDEO_DATA_DIR/uploads → cwd/public/uploads; isSafeUploadPath/resolveUploadFilePath "/uploads/" ve ".." kontrolü yapar; deleteUploadFile dosya yoksa (ENOENT) sessiz geçer; eski import yolları imageFormats'tan yeniden dışa aktarılır.
import path from "path";
import { promises as fs } from "fs";
import { ALLOWED_IMAGE_EXTENSIONS, ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_UPLOAD_BYTES } from "./imageFormats";

// Mevcut import yolları korunur; saf kurallar imageFormats.ts tek kaynağında.
export {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  detectImageFormat,
  extensionForImageFormat,
  mimeTypeForImageFormat,
  validateImageBytes,
} from "./imageFormats";
export type { ImageFormat, ImageValidation } from "./imageFormats";

export function isAllowedImageFile(file: File): boolean {
  if (!file || file.size <= 0) return false;
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return false;
  if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) return false;
  const ext = path.extname(file.name || "").toLowerCase();
  if (ext && !ALLOWED_IMAGE_EXTENSIONS.has(ext)) return false;
  return true;
}

function firstNonEmptyEnv(name: string): string | null {
  const value = process.env[name];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Runtime uploads base directory resolution (portable/isolated compatible):
 * 1) NEREDEO_UPLOADS_DIR (preferred, absolute or relative)
 * 2) <NEREDEO_DATA_DIR>/uploads
 * 3) <cwd>/public/uploads (dev/default fallback)
 */
export function getUploadsBaseDir(): string {
  const uploadsDir = firstNonEmptyEnv("NEREDEO_UPLOADS_DIR");
  if (uploadsDir) return path.resolve(/* turbopackIgnore: true */ uploadsDir);
  const dataDir = firstNonEmptyEnv("NEREDEO_DATA_DIR");
  if (dataDir) return path.resolve(/* turbopackIgnore: true */ dataDir, "uploads");
  return path.join(process.cwd(), "public", "uploads");
}

// Backward-compatible alias used by existing code.
export function getUploadsDir() {
  return getUploadsBaseDir();
}

export function isSafeUploadPath(imagePath: string | null | undefined): imagePath is string {
  if (!imagePath) return false;
  if (!imagePath.startsWith("/uploads/")) return false;
  if (imagePath.includes("\0")) return false;
  if (imagePath.includes("\\") || imagePath.includes("..")) return false;
  return true;
}

export function isWithinBaseDir(baseDir: string, targetPath: string): boolean {
  const base = path.resolve(baseDir);
  const target = path.resolve(targetPath);
  return target === base || target.startsWith(base + path.sep);
}

export function resolveUploadFilePath(imagePath: string): string | null {
  if (!isSafeUploadPath(imagePath)) return null;
  let relativePart: string;
  try {
    relativePart = decodeURIComponent(imagePath.slice("/uploads/".length));
  } catch {
    return null;
  }
  if (!relativePart) return null;
  if (relativePart.includes("\0") || relativePart.includes("\\") || relativePart.includes("..")) return null;
  // Allow nested segments only if safe after normalization, but uploads are expected flat; normalize to be strict.
  const baseDir = getUploadsBaseDir();
  const candidate = path.resolve(baseDir, relativePart);
  if (!isWithinBaseDir(baseDir, candidate)) return null;
  return candidate;
}

export async function deleteUploadFile(imagePath: string | null | undefined) {
  const target = typeof imagePath === "string" ? resolveUploadFilePath(imagePath) : null;
  if (!target) return;
  try {
    await fs.unlink(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
}

export function getSafeImageExtension(file: File): string {
  const ext = path.extname(file.name || "").toLowerCase();
  if (ALLOWED_IMAGE_EXTENSIONS.has(ext)) return ext === ".jpeg" ? ".jpg" : ext;
  if (file.type === "image/png") return ".png";
  if (file.type === "image/webp") return ".webp";
  if (file.type === "image/gif") return ".gif";
  return ".jpg";
}
