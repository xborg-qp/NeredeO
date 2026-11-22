// Sade: Öğrenci bilgi formunu bir kez göstermek için tarayıcıya konan anahtarın adını ve ayarlarını tutar.
// Teknik: STUDENT_PROFILE_COOKIE sabit adı; studentProfileCookieOptions httpOnly/sameSite=lax/path=/ ve 30 gün (2592000 sn) maxAge döner; secure yalnızca NEREDEO_SECURE_COOKIES=1 ise açılır, düz HTTP LAN'da kapalı kalır.
export const STUDENT_PROFILE_COOKIE = "neredeo_student_profile";

export function studentProfileCookieOptions(): {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NEREDEO_SECURE_COOKIES === "1",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  };
}
