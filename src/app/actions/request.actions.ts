// Sade: Öğrencinin "Onaya Gönder" düğmelerini talebe çevirir; hızlı stok ve iptal işlemlerini de yönetir.
// Teknik: itemPayload/devicePayload/consumablePayload formu JSON verisine indirger; submitPropose resmi yükleyip createChangeRequest(PENDING) oluşturur; adjustStockAction öğrenciyi talebe, yöneticiyi doğrudan updateItem/updateConsumable'a yönlendirir; cancelRequestAction sahip veya onay yetkisi ister; hepsi /requests?pending=1 ile döner.
"use server";

import { redirect } from "next/navigation";
import { isProposalActor } from "@/lib/adminAccess";
import { getActor, requirePermission } from "@/services/authorization";
import * as changeRequest from "@/services/change-request.service";
import * as consumableService from "@/services/consumable.service";
import * as itemService from "@/services/item.service";
import {
  imageFromForm,
  parseIdList,
  parseNonNegativeInt,
  parsePositiveInt,
  redirectWithError,
  removeImageRequested,
  requireActor,
  revalidateRequestSurfaces,
  runAction,
  str,
  strOrNull,
} from "./_shared";

function itemPayload(formData: FormData) {
  return {
    name: str(formData, "name"),
    category: strOrNull(formData, "category"),
    areaId: parsePositiveInt(formData.get("areaId")),
    locationNote: strOrNull(formData, "locationNote"),
    quantityTotal: parseNonNegativeInt(formData.get("quantityTotal"), 1),
    quantityAvailable: parseNonNegativeInt(formData.get("quantityAvailable"), 1),
    status: str(formData, "status") || "calisiyor",
    description: strOrNull(formData, "description"),
    removeImage: removeImageRequested(formData),
  };
}

function devicePayload(formData: FormData) {
  return {
    name: str(formData, "name"),
    deviceType: str(formData, "deviceType") || "COMPUTER",
    brand: strOrNull(formData, "brand"),
    model: strOrNull(formData, "model"),
    areaId: str(formData, "areaId") ? Number(str(formData, "areaId")) : null,
    locationNote: strOrNull(formData, "locationNote"),
    capabilities: strOrNull(formData, "capabilities"),
    specifications: strOrNull(formData, "specifications"),
    operationalStatus: str(formData, "operationalStatus") || "ACTIVE",
    supportedMaterials: formData.getAll("supportedMaterials").map(String).filter(Boolean),
    consumableIds: parseIdList(formData, "consumableIds"),
    removeImage: removeImageRequested(formData),
  };
}

function consumablePayload(formData: FormData) {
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
    removeImage: removeImageRequested(formData),
  };
}

async function submitPropose(
  entity: changeRequest.ChangeEntity,
  operation: changeRequest.ChangeOperation,
  formData: FormData,
  payload: Record<string, unknown>,
  targetId?: number
) {
  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    const imagePath = await imageFromForm(formData, "/requests");
    await changeRequest.createChangeRequest(actor, { entity, operation, targetId, payload, imagePath });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function proposeItemAction(formData: FormData) {
  return submitPropose("ITEM", "CREATE", formData, itemPayload(formData));
}

export async function proposeItemUpdateAction(id: number, formData: FormData) {
  return submitPropose("ITEM", "UPDATE", formData, itemPayload(formData), id);
}

export async function proposeItemDeleteAction(id: number) {
  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    await changeRequest.createChangeRequest(actor, { entity: "ITEM", operation: "DELETE", targetId: id, payload: {} });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function proposeDeviceAction(formData: FormData) {
  return submitPropose("DEVICE", "CREATE", formData, devicePayload(formData));
}

export async function proposeDeviceUpdateAction(id: number, formData: FormData) {
  return submitPropose("DEVICE", "UPDATE", formData, devicePayload(formData), id);
}

export async function proposeDeviceDeleteAction(id: number) {
  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    await changeRequest.createChangeRequest(actor, { entity: "DEVICE", operation: "DELETE", targetId: id, payload: {} });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function proposeConsumableAction(formData: FormData) {
  return submitPropose("CONSUMABLE", "CREATE", formData, consumablePayload(formData));
}

export async function proposeConsumableUpdateAction(id: number, formData: FormData) {
  return submitPropose("CONSUMABLE", "UPDATE", formData, consumablePayload(formData), id);
}

export async function proposeConsumableDeleteAction(id: number) {
  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    await changeRequest.createChangeRequest(actor, { entity: "CONSUMABLE", operation: "DELETE", targetId: id, payload: {} });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function proposeStockAdjustAction(formData: FormData) {
  const entity = str(formData, "entity");
  if (entity !== "ITEM" && entity !== "CONSUMABLE") redirectWithError("/requests", "invalid");
  const targetId = parsePositiveInt(formData.get("targetId"));
  if (!targetId) redirectWithError("/requests", "target");
  const delta = Number(str(formData, "delta"));
  if (!Number.isFinite(delta)) redirectWithError("/requests", "invalid");

  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    await changeRequest.createChangeRequest(actor, {
      entity,
      operation: "STOCK_ADJUST",
      targetId,
      payload: { delta },
    });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function proposeIssueAction(deviceId: number, formData: FormData) {
  const actor = await requireActor("inventory:propose");
  return runAction("/requests", async () => {
    await changeRequest.createChangeRequest(actor, {
      entity: "DEVICE_ISSUE",
      operation: "ISSUE_REPORT",
      targetId: deviceId,
      payload: {
        title: str(formData, "title"),
        description: strOrNull(formData, "description"),
        status: str(formData, "status") || "OPEN",
      },
    });
    revalidateRequestSurfaces();
    redirect("/requests?pending=1");
  });
}

export async function cancelRequestAction(id: number) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return runAction("/requests", async () => {
    await changeRequest.cancelChangeRequest(actor, id);
    revalidateRequestSurfaces();
    redirect("/requests?cancelled=1");
  });
}

/**
 * Hızlı stok formu: USER talebe çevirir, yöneticiler stoğu doğrudan günceller.
 * ITEM için mevcut adet (quantityAvailable), CONSUMABLE için stockQty değişir.
 */
export async function adjustStockAction(
  entity: "ITEM" | "CONSUMABLE",
  targetId: number,
  formData: FormData
) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  const errorPath = entity === "ITEM" ? `/items/${targetId}` : `/consumables/${targetId}`;
  const delta = Number(str(formData, "delta"));
  if (!Number.isInteger(targetId) || targetId <= 0 || !Number.isFinite(delta) || delta === 0) {
    redirectWithError(errorPath, "invalid");
  }

  if (isProposalActor(actor)) {
    return runAction(errorPath, async () => {
      await changeRequest.createChangeRequest(actor, {
        entity,
        operation: "STOCK_ADJUST",
        targetId,
        payload: { delta },
      });
      revalidateRequestSurfaces();
      redirect("/requests?pending=1");
    });
  }

  requirePermission(actor, entity === "ITEM" ? "item:manage" : "consumable:manage");
  return runAction(errorPath, async () => {
    if (entity === "ITEM") {
      const current = await itemService.getItem(targetId);
      if (!current) redirectWithError(errorPath, "notfound");
      await itemService.updateItem(targetId, {
        quantityAvailable: current.quantityAvailable + delta,
        approvedById: actor.id,
      });
    } else {
      const current = await consumableService.getConsumable(targetId);
      if (!current) redirectWithError(errorPath, "notfound");
      await consumableService.updateConsumable(targetId, {
        stockQty: current.stockQty + delta,
        approvedById: actor.id,
      });
    }
    revalidateRequestSurfaces();
    redirect(`${errorPath}?stock=1`);
  });
}
