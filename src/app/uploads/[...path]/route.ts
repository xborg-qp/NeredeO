// Sade: Sade: Yüklenen resimleri tarayıcıya güvenli biçimde sunar.
// Teknik: Teknik: runtime="nodejs", dynamic="force-dynamic"; getUploadsBaseDir + isWithinBaseDir ile klasör dışına çıkış engellenir; uzantıya göre Content-Type; path parameter segmentleri decode edilir.
import { promises as fs } from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getUploadsBaseDir, isWithinBaseDir } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function safeResolveUploadPath(segments: string[]): string | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  const decoded: string[] = [];
  for (const seg of segments) {
    let d: string;
    try {
      d = decodeURIComponent(seg);
    } catch {
      return null;
    }
    if (!d || d === "." || d === "..") return null;
    if (d.includes("\0") || d.includes("\\") || d.includes("/") ) return null;
    decoded.push(d);
  }
  const baseDir = getUploadsBaseDir();
  const candidate = path.resolve(baseDir, ...decoded);
  if (!isWithinBaseDir(baseDir, candidate)) return null;
  return candidate;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  const filePath = safeResolveUploadPath(segments || []);
  if (!filePath) return new NextResponse("Not Found", { status: 404 });

  try {
    const stat = await fs.stat(/* turbopackIgnore: true */ filePath);
    if (!stat.isFile()) return new NextResponse("Not Found", { status: 404 });
    const data = await fs.readFile(/* turbopackIgnore: true */ filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = CONTENT_TYPES[ext] || "application/octet-stream";
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(stat.size),
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
