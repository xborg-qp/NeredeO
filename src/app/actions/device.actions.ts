// Sade: Cihaz ve arıza formlarının düğmelerini yönetir; öğrenciyse talebe çevirir, öğretmense doğrudan kaydeder.
// Teknik: deviceFormData formu servis girişine indirger; inventoryActor propose bayrağıyla proposeDevice*/proposeIssueAction'a devreder; create/update/deleteDevice görsel yükler ve revalidateDeviceSurfaces çağırır; arıza (issue) ekleme/durum/silme ayrı fonksiyonlar, ikisi requireActor(\"device:manage\") ister.
"use server";

import { redirect } from "next/navigation";
import * as deviceService from "@/services/device.service";
import { proposeDeviceAction, proposeDeviceDeleteAction, proposeDeviceUpdateAction, proposeIssueAction } from "./request.actions";
import {
  imageFromForm,
  inventoryActor,
  parseIdList,
  parseNullableInt,
  redirectWithError,
  requireActor,
  removeImageRequested,
  revalidateDeviceSurfaces,
  runAction,
  str,
  strOrNull,
} from "./_shared";

function deviceFormData(formData: FormData) {
  return {
    name: str(formData, "name"),
    deviceType: str(formData, "deviceType") || "COMPUTER",
    brand: strOrNull(formData, "brand"),
    model: strOrNull(formData, "model"),
    areaId: parseNullableInt(formData.get("areaId")) ?? null,
    locationNote: strOrNull(formData, "locationNote"),
    capabilities: strOrNull(formData, "capabilities"),
    specifications: strOrNull(formData, "specifications"),
    operationalStatus: str(formData, "operationalStatus") || "ACTIVE",
    supportedMaterials: formData.getAll("supportedMaterials").map(String).filter(Boolean),
    consumableIds: parseIdList(formData, "consumableIds"),
  };
}

export async function createDeviceAction(formData: FormData) {
  const { actor, propose } = await inventoryActor("device:manage");
  if (propose) return proposeDeviceAction(formData);
  return runAction("/admin/devices/new", async () => {
    const imagePath = await imageFromForm(formData, "/admin/devices/new");
    const device = await deviceService.createDevice({
      ...deviceFormData(formData),
      imagePath,
      createdById: actor.id,
      approvedById: actor.id,
    });
    revalidateDeviceSurfaces(device.id);
    redirect("/admin/devices");
  });
}

export async function updateDeviceAction(id: number, formData: FormData) {
  const { actor, propose } = await inventoryActor("device:manage");
  if (propose) return proposeDeviceUpdateAction(id, formData);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/devices");
  return runAction(`/admin/devices/${id}/edit`, async () => {
    const imagePath = await imageFromForm(formData, `/admin/devices/${id}/edit`);
    await deviceService.updateDevice(id, {
      ...deviceFormData(formData),
      ...(imagePath ? { imagePath } : {}),
      removeImage: removeImageRequested(formData),
      approvedById: actor.id,
    });
    revalidateDeviceSurfaces(id);
    redirect("/admin/devices");
  });
}

export async function deleteDeviceAction(id: number) {
  const { propose } = await inventoryActor("device:manage");
  if (propose) return proposeDeviceDeleteAction(id);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/devices");
  return runAction("/admin/devices", async () => {
    await deviceService.deleteDevice(id);
    revalidateDeviceSurfaces(id);
    redirect("/admin/devices");
  });
}

export async function createDeviceIssueAction(deviceId: number, formData: FormData) {
  const { actor, propose } = await inventoryActor("device:manage");
  if (propose) return proposeIssueAction(deviceId, formData);
  if (!Number.isInteger(deviceId) || deviceId <= 0) redirect("/admin/devices");
  return runAction(`/admin/devices/${deviceId}/edit`, async () => {
    const title = str(formData, "title");
    const status = str(formData, "status") || "OPEN";
    if (!title) redirectWithError(`/admin/devices/${deviceId}/edit`, "issue_invalid");

    await deviceService.createDeviceIssue(deviceId, {
      title,
      description: strOrNull(formData, "description"),
      status,
      createdById: actor.id,
      approvedById: actor.id,
    });
    revalidateDeviceSurfaces(deviceId);
    redirect(`/admin/devices/${deviceId}/edit`);
  });
}

export async function updateDeviceIssueStatusAction(issueId: number, deviceId: number, formData: FormData) {
  await requireActor("device:manage");
  if (!Number.isInteger(issueId) || !Number.isInteger(deviceId)) redirect("/admin/devices");
  return runAction(`/admin/devices/${deviceId}/edit`, async () => {
    await deviceService.updateDeviceIssueStatus(issueId, deviceId, str(formData, "status") || "OPEN");
    revalidateDeviceSurfaces(deviceId);
    redirect(`/admin/devices/${deviceId}/edit`);
  });
}

export async function deleteDeviceIssueAction(issueId: number, deviceId: number) {
  await requireActor("device:manage");
  if (!Number.isInteger(issueId) || !Number.isInteger(deviceId)) redirect("/admin/devices");
  return runAction(`/admin/devices/${deviceId}/edit`, async () => {
    await deviceService.deleteDeviceIssue(issueId, deviceId);
    revalidateDeviceSurfaces(deviceId);
    redirect(`/admin/devices/${deviceId}/edit`);
  });
}
