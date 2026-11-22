// Sade: Öğrenciye ilk girişte okul numarası ve sınıfını sormanın küçük sayfasıdır; ad soyad sorulmaz.
// Teknik: getActor + canOpenStudentProfile kapısı yalnızca USER'ı geçirir; cookies() tarayıcı anahtarını okur, getStudentProfile eksik alanları kontrol eder; anahtar var ve iki alan doluysa /requests'e yönlendirir; form saveStudentProfileAction'a bağlanır.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { saveStudentProfileAction } from "@/app/actions/student-profile.actions";
import { STUDENT_PROFILE_COOKIE } from "@/lib/student-profile-cookie";
import { getActor } from "@/services/authorization";
import { canOpenStudentProfile, getStudentProfile } from "@/services/student-profile.service";

export default async function StudentProfilePage() {
  const actor = await getActor();
  if (!actor || !canOpenStudentProfile(actor)) redirect("/requests");

  const profile = await getStudentProfile(actor.id);
  const alreadyPrompted = (await cookies()).has(STUDENT_PROFILE_COOKIE);
  if (alreadyPrompted && profile?.okulNo && profile?.sinif) redirect("/requests");

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Öğrenci Bilgileri</h1>
        <p className="mt-1 text-sm text-gray-600">
          Okul numaranızı ve sınıfınızı yazın. Bu bilgiler yalnızca görevli öğretmenler tarafından görülür; ikisi de isteğe bağlıdır.
        </p>
      </div>
      <form action={saveStudentProfileAction} className="space-y-4 rounded-lg border bg-white p-5">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="okulNo">Okul No</label>
          <input
            id="okulNo"
            name="okulNo"
            defaultValue={profile?.okulNo ?? ""}
            className="w-full rounded border px-3 py-2"
            placeholder="Örn. 1234"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="sinif">Sınıf</label>
          <input
            id="sinif"
            name="sinif"
            defaultValue={profile?.sinif ?? ""}
            className="w-full rounded border px-3 py-2"
            placeholder="Örn. 9-A"
          />
        </div>
        <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white hover:bg-blue-800">
          Kaydet ve Devam Et
        </button>
      </form>
    </div>
  );
}
