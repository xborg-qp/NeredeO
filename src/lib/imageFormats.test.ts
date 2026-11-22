// Sade: Görsel imza tanımayı dosya adına bağlı olmadan doğrular.
// Teknik: detectImageFormat yalnızca baytlara bakar; uzantı/MIME eşlemesi ve izinli MIME listesi kontrol edilir.
import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  detectImageFormat,
  extensionForImageFormat,
  mimeTypeForImageFormat,
  validateImageBytes,
} from "./imageFormats";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 0x10, 0x00, 0x00, 0x00, ...Buffer.from("WEBP")]);
const GIF87 = Uint8Array.from([...Buffer.from("GIF87a"), 0x01, 0x00]);
const GIF89 = Uint8Array.from([...Buffer.from("GIF89a"), 0x01, 0x00]);

describe("detectImageFormat", () => {
  it.each([
    [JPEG, "jpeg"],
    [PNG, "png"],
    [WEBP, "webp"],
    [GIF87, "gif"],
    [GIF89, "gif"],
  ])("geçerli imzayı algılar", (bytes, expected) => {
    expect(detectImageFormat(bytes)).toBe(expected);
  });

  it.each([
    Uint8Array.from([]),
    Uint8Array.from([0x89, 0x50, 0x4e]), // kesik PNG imzası
    Uint8Array.from([0xff, 0xd8]), // kesik JPEG imzası
    Buffer.from("<script>alert(1)</script>"),
    Buffer.from("RIFF0000JPEG0000"),
  ])("geçersiz/kesik imzayı reddeder", (bytes) => {
    expect(detectImageFormat(bytes)).toBeNull();
  });

  it("dosya adı ve MIME yerine yalnızca baytlara güvenir", () => {
    expect(detectImageFormat(PNG)).toBe("png");
    expect(detectImageFormat(JPEG)).toBe("jpeg");
  });
});

describe("format -> uzantı/MIME eşlemesi", () => {
  it("uzantıları imzadan türetir", () => {
    expect(extensionForImageFormat("jpeg")).toBe(".jpg");
    expect(extensionForImageFormat("png")).toBe(".png");
    expect(extensionForImageFormat("webp")).toBe(".webp");
    expect(extensionForImageFormat("gif")).toBe(".gif");
  });

  it("MIME tiplerini imzadan türetir", () => {
    expect(mimeTypeForImageFormat("jpeg")).toBe("image/jpeg");
    expect(mimeTypeForImageFormat("png")).toBe("image/png");
    expect(mimeTypeForImageFormat("webp")).toBe("image/webp");
    expect(mimeTypeForImageFormat("gif")).toBe("image/gif");
  });

  it("izinli MIME listesi gif içerir", () => {
    expect(ALLOWED_IMAGE_MIME_TYPES.has("image/gif")).toBe(true);
    expect(ALLOWED_IMAGE_EXTENSIONS.has(".gif")).toBe(true);
  });
});

describe("validateImageBytes", () => {
  it("geçerli baytları formatla kabul eder", () => {
    expect(validateImageBytes(PNG)).toEqual({ ok: true, format: "png" });
  });

  it("boş yükü reddeder", () => {
    expect(validateImageBytes(new Uint8Array([]))).toEqual({ ok: false, reason: "empty" });
  });

  it("5MB sınırını aşan yükü reddeder", () => {
    const oversized = new Uint8Array(MAX_IMAGE_UPLOAD_BYTES + 1);
    oversized.set(PNG);
    expect(validateImageBytes(oversized)).toEqual({ ok: false, reason: "too_large" });
  });

  it("sahte MIME/uzantıya rağmen geçersiz imzayı reddeder", () => {
    expect(validateImageBytes(Buffer.from("<html>not an image</html>"))).toEqual({
      ok: false,
      reason: "unsupported",
    });
  });
});
