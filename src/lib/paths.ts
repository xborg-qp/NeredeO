// Sade: Adresleri (linkleri) düzeltir; site alt klasörde yayında olsa bile veritabanındaki ham "/uploads/..." yolları bozulmaz.
// Teknik: normalizeBasePath boş değeri "" yapar; appPath/uploadUrl/stripBasePath için BASE_PATH, NEXT_PUBLIC_BASE_PATH değişkeninden türetilir.
/**
 * basePath yardımcıları.
 *
 * Next.js <Link> ve redirect() basePath'i otomatik uygular; ham <img>/<a>/fetch
 * URL'leri ve DB'de saklanan "/uploads/..." değerleri uygulanmaz. Bu modül yalnızca
 * o ham URL'leri sunum anında prefixler — DB değeri daima ham kalır.
 */

export function normalizeBasePath(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return `/${trimmed.replace(/^\/+/, "")}`;
}

export const BASE_PATH = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH ?? "");

export function appPath(path: string, basePath: string = BASE_PATH): string {
  if (!path) return basePath || "/";
  if (!path.startsWith("/")) return path;
  if (path === "/") return basePath || "/";

  const prefix = normalizeBasePath(basePath);
  if (prefix && (path === prefix || path.startsWith(`${prefix}/`))) return path;
  return `${prefix}${path}`;
}

export function uploadUrl(
  imagePath: string | null | undefined,
  basePath: string = BASE_PATH
): string | null {
  if (!imagePath) return null;
  if (!imagePath.startsWith("/uploads/")) return imagePath;
  return appPath(imagePath, basePath);
}

export function stripBasePath(pathname: string, basePath: string = BASE_PATH): string {
  const prefix = normalizeBasePath(basePath);
  if (!prefix) return pathname;
  if (pathname === prefix) return "/";
  if (!pathname.startsWith(`${prefix}/`)) return pathname;
  return pathname.slice(prefix.length);
}
