// Sade: Öğrencinin okul numarasını ve sınıfını yazdığı küçük sayfa; ad soyad sorulmaz, menü linkiyle her zaman düzenlenebilir.
// Teknik: getActor + canOpenStudentProfile kapısı yalnızca USER'ı geçirir; getStudentProfile mevcut değerleri forma doldurur; "bir kez sorulma" kuralı giriş action'ındaki çerez anahtarıyla uygulanır, bu sayfa anahtara bakmaz; form saveStudentProfileAction'a bağlanır.
import { redirect } from "next/navigation";
import { saveStudentProfileAction } from "@/app/actions/student-profile.actions";
import { getActor } from "@/services/authorization";
import { canOpenStudentProfile, getStudentProfile } from "@/services/student-profile.service";

export default async function StudentProfilePage() {
  const actor = await getActor();
  if (!actor || !canOpenStudentProfile(actor)) redirect("/requests");

  const profile = await getStudentProfile(actor.id);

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
