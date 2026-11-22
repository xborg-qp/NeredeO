// Sade: Alan/durum ekleme-silme ve ana yönetici şifresi değiştirme düğmelerini yönetir.
// Teknik: changePasswordAction \"super:manage\" ister, servis hata kodu döndürürse ?pwdError= ile geri yönlendirir, başarıda createSessionCookie ile oturumu tazeler; alan/durum işlemleri adminActor(\"catalog:manage\") kapısından geçer; hepsi revalidateCatalogSurfaces çağırır.
"use server";

import { redirect } from "next/navigation";
import { createSessionCookie } from "@/lib/auth";
import * as adminService from "@/services/admin.service";
import { adminActor, revalidateCatalogSurfaces, requireActor, runAction, str, strOrNull } from "./_shared";

export async function changePasswordAction(formData: FormData) {
  const actor = await requireActor("super:manage");
  const current = str(formData, "currentPassword");
  const nextPassword = str(formData, "newPassword");
  const confirm = str(formData, "confirmPassword");

  return runAction("/admin/settings", async () => {
    const error = await adminService.changeAdminPassword(current, nextPassword, confirm);
    if (error) redirect(`/admin/settings?pwdError=${encodeURIComponent(error)}`);
    await createSessionCookie(actor.id);
    revalidateCatalogSurfaces();
    redirect("/admin/settings?pwdOk=1");
  });
}

export async function createAreaAction(formData: FormData) {
  await adminActor("catalog:manage");
  return runAction("/admin/areas", async () => {
    await adminService.createArea(str(formData, "name"), strOrNull(formData, "description"));
    revalidateCatalogSurfaces();
    redirect("/admin/areas?ok=1");
  });
}

export async function deleteAreaAction(id: number) {
  await adminActor("catalog:manage");
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/areas?error=invalid");
  return runAction("/admin/areas", async () => {
    await adminService.deleteArea(id);
    revalidateCatalogSurfaces();
    redirect("/admin/areas?ok=1");
  });
}

export async function createStatusAction(formData: FormData) {
  await adminActor("catalog:manage");
  return runAction("/admin/statuses", async () => {
    await adminService.createStatus(str(formData, "label"));
    revalidateCatalogSurfaces();
    redirect("/admin/statuses?ok=1");
  });
}

export async function deleteStatusAction(id: number) {
  await adminActor("catalog:manage");
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/statuses?error=invalid");
  return runAction("/admin/statuses", async () => {
    await adminService.deleteStatus(id);
    revalidateCatalogSurfaces();
    redirect("/admin/statuses?ok=1");
  });
}
