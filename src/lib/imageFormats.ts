// Sade: Resmin gerçekten resim olduğunu içerik imzasından anlar; dosya adına veya MIME tipine inanmaz.
// Teknik: jpeg/png/webp/gif imza kontrolü ve 5 MB sınırı; saf fonksiyonlar (fs/path yok) — istemci aynı kuralları doğrudan kullanır, sunucu upload.ts üzerinden yeniden dışa aktarır.
/**
 * Saf (Node bağımlılığı olmayan) görsel biçimi kuralları.
 * upload.ts sunucu tarafında re-export eder; ImageCropUpload.tsx istemcide
 * doğrudan buradan import eder (fs/path client bundle'a girmesin diye).
 */

export type ImageFormat = "jpeg" | "png" | "webp" | "gif";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

export function detectImageFormat(input: Uint8Array | ArrayBuffer): ImageFormat | null {
  const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= PNG_SIGNATURE.length && PNG_SIGNATURE.every((value, i) => bytes[i] === value)) return "png";
  if (bytes.length >= 12 && matchesAscii(bytes, 0, "RIFF") && matchesAscii(bytes, 8, "WEBP")) return "webp";
  if (
    bytes.length >= 6 &&
    (matchesAscii(bytes, 0, "GIF87a") || matchesAscii(bytes, 0, "GIF89a"))
  ) {
    return "gif";
  }

  return null;
}

export function extensionForImageFormat(format: ImageFormat): string {
  switch (format) {
    case "jpeg":
      return ".jpg";
    case "png":
      return ".png";
    case "webp":
      return ".webp";
    case "gif":
      return ".gif";
  }
}

export function mimeTypeForImageFormat(format: ImageFormat): string {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
  }
}

export type ImageValidation =
  | { ok: true; format: ImageFormat }
  | { ok: false; reason: "empty" | "too_large" | "unsupported" };

export function validateImageBytes(input: Uint8Array | ArrayBuffer): ImageValidation {
  const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;
  if (bytes.length === 0) return { ok: false, reason: "empty" };
  if (bytes.length > MAX_IMAGE_UPLOAD_BYTES) return { ok: false, reason: "too_large" };

  const format = detectImageFormat(bytes);
  if (!format) return { ok: false, reason: "unsupported" };
  return { ok: true, format };
}
