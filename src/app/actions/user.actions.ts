// Sade: Görevli ekleme/düzenleme/silme ve erişim kodu yenileme düğmelerinin sunucu tarafını yönetir.
// Teknik: requireActor("user:manage") kapısı; runAction servis hatalarını ?error= sorgusuna çevirir; yeni kod üretildiğinde /admin?ok=1&code=... ile gösterilir; ilgili sayfalar revalidate edilir.
"use server";

import { redirect } from "next/navigation";
import * as userService from "@/services/user.service";
import { parsePositiveInt, revalidateUserSurfaces, requireActor, runAction, str } from "./_shared";

function managedRole(value: string): "ADMIN" | "USER" | null {
  return value === "ADMIN" || value === "USER" ? value : null;
}

export async function createUserAction(formData: FormData) {
  const actor = await requireActor("user:manage");
  const role = managedRole(str(formData, "role"));
  if (!role) redirect("/admin?error=role");

  return runAction("/admin", async () => {
    const { accessCode } = await userService.createUser(actor, { displayName: str(formData, "displayName"), role });
    revalidateUserSurfaces();
    redirect(`/admin?ok=1&code=${encodeURIComponent(accessCode)}`);
  });
}

export async function updateUserAction(id: number, formData: FormData) {
  const actor = await requireActor("user:manage");
  if (!Number.isInteger(id) || id <= 0) redirect("/admin?error=invalid");

  return runAction("/admin", async () => {
    const role = managedRole(str(formData, "role"));
    await userService.updateUser(actor, id, {
      displayName: str(formData, "displayName") || undefined,
      isActive: formData.get("isActive") !== "off",
      role: role ?? undefined,
    });
    revalidateUserSurfaces();
    redirect("/admin?ok=1");
  });
}

export async function deleteUserAction(id: number) {
  const actor = await requireActor("user:manage");
  if (!Number.isInteger(id) || id <= 0) redirect("/admin?error=invalid");

  return runAction("/admin", async () => {
    await userService.deleteUser(actor, id);
    revalidateUserSurfaces();
    redirect("/admin?ok=1");
  });
}

export async function rotateAccessCodeAction(id: number) {
  const actor = await requireActor("user:manage");
  const userId = parsePositiveInt(String(id));
  if (!userId) redirect("/admin?error=invalid");

  return runAction("/admin", async () => {
    const accessCode = await userService.rotateAccessCode(actor, userId);
    revalidateUserSurfaces();
    redirect(`/admin?ok=1&code=${encodeURIComponent(accessCode)}`);
  });
}
