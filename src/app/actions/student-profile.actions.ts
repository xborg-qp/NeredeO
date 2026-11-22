// Sade: Öğrencinin okul no/sınıf formunu kaydeder ve tarayıcıya "bu formu sordum" anahtarını koyar.
// Teknik: "use server" action'ı getActor + canOpenStudentProfile ile yalnızca USER'a açılır; saveStudentProfile boşlukları temizler; çerez studentProfileCookieOptions (secure yalnızca NEREDEO_SECURE_COOKIES=1) ile 30 gün yazılır; /requests'e yönlendirir.
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { STUDENT_PROFILE_COOKIE, studentProfileCookieOptions } from "@/lib/student-profile-cookie";
import { getActor } from "@/services/authorization";
import { canOpenStudentProfile, saveStudentProfile } from "@/services/student-profile.service";
import { strOrNull } from "./_shared";

export async function saveStudentProfileAction(formData: FormData) {
  const actor = await getActor();
  if (!actor || !canOpenStudentProfile(actor)) redirect("/requests");

  await saveStudentProfile(actor.id, {
    okulNo: strOrNull(formData, "okulNo"),
    sinif: strOrNull(formData, "sinif"),
  });
  (await cookies()).set(STUDENT_PROFILE_COOKIE, "1", studentProfileCookieOptions());
  redirect("/requests");
}
