// Sade: Giriş formundan gelen şifreyi veya erişim kodunu doğrular, oturum çerezini açar; çıkışta kapatır.
// Teknik: superAdminLoginAction ilk yönetici şifresini, accessCodeLoginAction NRD kodunu kullanır; USER girişinde oturum açılmadan önce touchStudentUsage ile son kullanımı yazar; tarayıcı anahtarı yoksa ilk girişte /student-profile'a, varsa /requests'e yönlendirir; ADMIN/SUPER_ADMIN /admin; hata ?error=... sorgusuna döner.
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { clearSessionCookie, createSessionCookie } from "@/lib/auth";
import { STUDENT_PROFILE_COOKIE } from "@/lib/student-profile-cookie";
import { getActor } from "@/services/authorization";
import { isServiceError } from "@/services/errors";
import * as userService from "@/services/user.service";
import { touchStudentUsage } from "@/services/student-profile.service";
import { str } from "./_shared";

export async function superAdminLoginAction(formData: FormData) {
  const actor = await getActor();
  if (actor) redirect(actor.role === "USER" ? "/requests" : "/admin");

  try {
    const user = await userService.authenticateSuperAdminPassword(str(formData, "password"));
    if (!user) redirect("/login?error=1");
    await createSessionCookie(user.id);
  } catch (error) {
    if (isServiceError(error) || error instanceof Error) {
      if (String(error).includes("REDIRECT")) throw error;
      redirect("/login?error=1");
    }
    throw error;
  }
  redirect("/admin");
}

export async function accessCodeLoginAction(formData: FormData) {
  const actor = await getActor();
  if (actor) redirect(actor.role === "USER" ? "/requests" : "/admin");

  const user = await userService.authenticateAccessCode(str(formData, "accessCode"));
  if (!user) redirect("/login?error=code");
  if (user.role === "USER") await touchStudentUsage(user.id);
  await createSessionCookie(user.id);
  if (user.role === "USER" && !(await cookies()).has(STUDENT_PROFILE_COOKIE)) redirect("/student-profile");
  redirect(user.role === "USER" ? "/requests" : "/admin");
}

/** Eski tek şifreli form için geriye uyumlu takma ad. */
export async function loginAction(formData: FormData) {
  return superAdminLoginAction(formData);
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/");
}
