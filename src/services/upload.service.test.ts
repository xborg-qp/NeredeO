// Sade: Görsel yüklemenin güvenliğini korur.
// Teknik: Geçerli PNG/GIF kabul, imzadan uzantı, sahte MIME ve boş dosya reddi; hiçbir zaman yanlış dosya yazılmaz.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { saveUploadedImage } from "./upload.service";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const GIF = Uint8Array.from([...Buffer.from("GIF89a"), 0x01, 0x00]);

let uploadsDir: string;
let previousEnv: string | undefined;

function imageFile(bytes: Uint8Array, name: string, type: string): File {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new File([buffer], name, { type });
}

async function listFiles(): Promise<string[]> {
  return fs.readdir(uploadsDir);
}

function successfulPath(result: Awaited<ReturnType<typeof saveUploadedImage>>): string {
  expect(result).not.toBeNull();
  if (!result) throw new Error("Beklenen yükleme sonucu null döndü");
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(`Beklenmeyen yükleme hatası: ${result.reason}`);
  return result.imagePath;
}

beforeAll(async () => {
  uploadsDir = await fs.mkdtemp(path.join(os.tmpdir(), "neredeo-upload-service-"));
  previousEnv = process.env.NEREDEO_UPLOADS_DIR;
  process.env.NEREDEO_UPLOADS_DIR = uploadsDir;
});

afterAll(async () => {
  if (previousEnv === undefined) delete process.env.NEREDEO_UPLOADS_DIR;
  else process.env.NEREDEO_UPLOADS_DIR = previousEnv;
  await fs.rm(uploadsDir, { recursive: true, force: true });
});

describe("saveUploadedImage", () => {
  it("geçerli PNG dosyasını ham /uploads/ yoluyla kaydeder", async () => {
    const result = await saveUploadedImage(imageFile(PNG, "foto.png", "image/png"));

    const imagePath = successfulPath(result);
    expect(imagePath).toMatch(/^\/uploads\/\d+-[a-z0-9]+\.png$/);
    const written = await fs.readFile(path.join(uploadsDir, path.basename(imagePath)));
    expect(new Uint8Array(written)).toEqual(PNG);
  });

  it("uzantıyı dosya adından değil imzadan türetir", async () => {
    const result = await saveUploadedImage(imageFile(JPEG, "yanlis.png", "image/png"));

    expect(successfulPath(result)).toMatch(/\.jpg$/);
  });

  it("gif dosyasını kabul eder", async () => {
    const result = await saveUploadedImage(imageFile(GIF, "anim.gif", "image/gif"));

    expect(successfulPath(result)).toMatch(/\.gif$/);
  });

  it("sahte MIME ve .png uzantılı HTML dosyasını reddeder, yazmaz", async () => {
    const before = await listFiles();
    const result = await saveUploadedImage(
      imageFile(Buffer.from("<script>alert(1)</script>"), "sahte.png", "image/png")
    );

    expect(result).toEqual({ ok: false, reason: "unsupported" });
    expect(await listFiles()).toEqual(before);
  });

  it("boş dosyayı reddeder", async () => {
    const result = await saveUploadedImage(imageFile(new Uint8Array([]), "bos.png", "image/png"));

    expect(result).toEqual({ ok: false, reason: "empty" });
  });

  it("5MB üzeri dosyayı reddeder", async () => {
    const oversized = new Uint8Array(5 * 1024 * 1024 + 1);
    oversized.set(PNG);
    const result = await saveUploadedImage(imageFile(oversized, "buyuk.png", "image/png"));

    expect(result).toEqual({ ok: false, reason: "too_large" });
  });

  it("dosya yoksa null döndürür (formda görsel seçilmemiş)", async () => {
    expect(await saveUploadedImage(null)).toBeNull();
  });
});
