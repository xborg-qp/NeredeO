// Sade: Öğrenci bilgi formunun tarayıcı anahtarının güvenli ayarlarını doğrular.
// Teknik: NEREDEO_SECURE_COOKIES yok/0 ise secure=false, 1 ise true beklenir; httpOnly, sameSite, path ve 30 günlük maxAge sabitleri kontrol edilir; ortam değişkeni test sonrası geri konur.
import { afterEach, describe, expect, it } from "vitest";
import { STUDENT_PROFILE_COOKIE, studentProfileCookieOptions } from "./student-profile-cookie";

const original = process.env.NEREDEO_SECURE_COOKIES;

afterEach(() => {
  if (original === undefined) delete process.env.NEREDEO_SECURE_COOKIES;
  else process.env.NEREDEO_SECURE_COOKIES = original;
});

describe("öğrenci profili çerez anahtarı", () => {
  it("düz HTTP LAN için güvenli bayrağını kapatır", () => {
    delete process.env.NEREDEO_SECURE_COOKIES;
    expect(studentProfileCookieOptions().secure).toBe(false);

    process.env.NEREDEO_SECURE_COOKIES = "0";
    expect(studentProfileCookieOptions().secure).toBe(false);
  });

  it("HTTPS için güvenli bayrağını açar", () => {
    process.env.NEREDEO_SECURE_COOKIES = "1";
    expect(studentProfileCookieOptions().secure).toBe(true);
  });

  it("çerez adı ve kalıcı ayarları sabittir", () => {
    delete process.env.NEREDEO_SECURE_COOKIES;
    expect(STUDENT_PROFILE_COOKIE).toBe("neredeo_student_profile");
    expect(studentProfileCookieOptions()).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 2592000,
    });
  });
});
