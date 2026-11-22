// Sade: Eşya formlarının düğmelerini yönetir; öğrenciyse talebe çevirir, öğretmense doğrudan kaydeder.
// Teknik: inventoryActor(\"item:manage\") propose bayrağını verir; true ise request.actions'taki propose*Action'a devreder; aksi halde imageFromForm ile resmi yükler, item.service'i çağırır; runAction hataları ?error= sorgusuna çevirir; revalidateItemSurfaces ilgili sayfaları tazeler.
"use server";

import { redirect } from "next/navigation";
import * as itemService from "@/services/item.service";
import { proposeItemAction, proposeItemDeleteAction, proposeItemUpdateAction } from "./request.actions";
import {
  inventoryActor,
  imageFromForm,
  parseNonNegativeInt,
  parsePositiveInt,
  redirectWithError,
  removeImageRequested,
  revalidateItemSurfaces,
  runAction,
  str,
  strOrNull,
} from "./_shared";

export async function createItemAction(formData: FormData) {
  const { actor, propose } = await inventoryActor("item:manage");
  if (propose) return proposeItemAction(formData);
  return runAction("/admin/items/new", async () => {
    const areaId = parsePositiveInt(formData.get("areaId"));
    if (!areaId) redirectWithError("/admin/items/new", "area");
    const imagePath = await imageFromForm(formData, "/admin/items/new");
    await itemService.createItem({
      name: str(formData, "name"),
      category: strOrNull(formData, "category"),
      areaId,
      locationNote: strOrNull(formData, "locationNote"),
      quantityTotal: parseNonNegativeInt(formData.get("quantityTotal"), 1),
      quantityAvailable: parseNonNegativeInt(formData.get("quantityAvailable"), 1),
      status: str(formData, "status") || "calisiyor",
      description: strOrNull(formData, "description"),
      imagePath,
      createdById: actor.id,
      approvedById: actor.id,
    });
    revalidateItemSurfaces();
    redirect("/admin");
  });
}

export async function updateItemAction(id: number, formData: FormData) {
  const { actor, propose } = await inventoryActor("item:manage");
  if (propose) return proposeItemUpdateAction(id, formData);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin");
  return runAction(`/admin/items/${id}/edit`, async () => {
    const areaId = parsePositiveInt(formData.get("areaId"));
    if (!areaId) redirectWithError(`/admin/items/${id}/edit`, "area");
    const existing = await itemService.getItem(id);
    if (!existing) redirect("/admin?error=notfound");

    const imagePath = await imageFromForm(formData, `/admin/items/${id}/edit`);
    await itemService.updateItem(id, {
      name: str(formData, "name"),
      category: strOrNull(formData, "category"),
      areaId,
      locationNote: strOrNull(formData, "locationNote"),
      quantityTotal: parseNonNegativeInt(formData.get("quantityTotal"), existing.quantityTotal),
      quantityAvailable: parseNonNegativeInt(formData.get("quantityAvailable"), existing.quantityAvailable),
      status: str(formData, "status") || existing.status,
      description: strOrNull(formData, "description"),
      ...(imagePath ? { imagePath } : {}),
      removeImage: removeImageRequested(formData),
      approvedById: actor.id,
    });
    revalidateItemSurfaces(id);
    redirect("/admin");
  });
}

export async function deleteItemAction(id: number) {
  const { propose } = await inventoryActor("item:manage");
  if (propose) return proposeItemDeleteAction(id);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin");
  return runAction("/admin", async () => {
    await itemService.deleteItem(id);
    revalidateItemSurfaces(id);
    redirect("/admin");
  });
}
