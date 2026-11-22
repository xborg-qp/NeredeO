// Sade: Öğretmenin Onayla / Reddet düğmelerini talebe uygular; sonucu onay sayfasına bildirir.
// Teknik: iki fonksiyon da requireActor(\"approval:manage\") kapısından geçer; approveChangeRequest/rejectChangeRequest servisini çağırır; runAction hataları ?error= yapar; revalidateRequestSurfaces talep ve pano sayfalarını tazeler; red notu formdan str() ile okunur.
"use server";

import { redirect } from "next/navigation";
import * as changeRequest from "@/services/change-request.service";
import { requireActor, revalidateRequestSurfaces, runAction, str } from "./_shared";

export async function approveRequestAction(id: number) {
  const actor = await requireActor("approval:manage");
  return runAction("/admin/requests", async () => {
    await changeRequest.approveChangeRequest(actor, id);
    revalidateRequestSurfaces();
    redirect("/admin/requests?approved=1");
  });
}

export async function rejectRequestAction(id: number, formData: FormData) {
  const actor = await requireActor("approval:manage");
  return runAction("/admin/requests", async () => {
    await changeRequest.rejectChangeRequest(actor, id, str(formData, "note"));
    revalidateRequestSurfaces();
    redirect("/admin/requests?rejected=1");
  });
}
