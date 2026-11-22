// Sade: Sarf formlarının düğmelerini yönetir; öğrenciyse talebe çevirir, öğretmense doğrudan kaydeder.
// Teknik: consumableFormData formu servis girişine indirger (tip, birim, stok, bağlı cihazlar); inventoryActor propose bayrağıyla proposeConsumable*Action'a devreder; create/update/delete görsel yükler ve revalidateConsumableSurfaces çağırır; hepsi /admin/consumables sayfasına yönlendirir.
"use server";

import { redirect } from "next/navigation";
import * as consumableService from "@/services/consumable.service";
import { proposeConsumableAction, proposeConsumableDeleteAction, proposeConsumableUpdateAction } from "./request.actions";
import {
  imageFromForm,
  inventoryActor,
  parseIdList,
  parseNonNegativeInt,
  removeImageRequested,
  revalidateConsumableSurfaces,
  runAction,
  str,
  strOrNull,
} from "./_shared";

function consumableFormData(formData: FormData) {
  return {
    name: str(formData, "name"),
    consumableType: str(formData, "consumableType") || "GENERAL",
    unit: str(formData, "unit") || "ADET",
    materialTag: strOrNull(formData, "materialTag"),
    color: strOrNull(formData, "color"),
    brand: strOrNull(formData, "brand"),
    model: strOrNull(formData, "model"),
    stockQty: parseNonNegativeInt(formData.get("stockQty"), 0),
    notes: strOrNull(formData, "notes"),
    deviceIds: parseIdList(formData, "deviceIds"),
  };
}

export async function createConsumableAction(formData: FormData) {
  const { actor, propose } = await inventoryActor("consumable:manage");
  if (propose) return proposeConsumableAction(formData);
  return runAction("/admin/consumables/new", async () => {
    const imagePath = await imageFromForm(formData, "/admin/consumables/new");
    const consumable = await consumableService.createConsumable({
      ...consumableFormData(formData),
      imagePath,
      createdById: actor.id,
      approvedById: actor.id,
    });
    revalidateConsumableSurfaces(consumable.id);
    redirect("/admin/consumables");
  });
}

export async function updateConsumableAction(id: number, formData: FormData) {
  const { actor, propose } = await inventoryActor("consumable:manage");
  if (propose) return proposeConsumableUpdateAction(id, formData);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/consumables");
  return runAction(`/admin/consumables/${id}/edit`, async () => {
    const imagePath = await imageFromForm(formData, `/admin/consumables/${id}/edit`);
    await consumableService.updateConsumable(id, {
      ...consumableFormData(formData),
      ...(imagePath ? { imagePath } : {}),
      removeImage: removeImageRequested(formData),
      approvedById: actor.id,
    });
    revalidateConsumableSurfaces(id);
    redirect("/admin/consumables");
  });
}

export async function deleteConsumableAction(id: number) {
  const { propose } = await inventoryActor("consumable:manage");
  if (propose) return proposeConsumableDeleteAction(id);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/consumables");
  return runAction("/admin/consumables", async () => {
    await consumableService.deleteConsumable(id);
    revalidateConsumableSurfaces(id);
    redirect("/admin/consumables");
  });
}
