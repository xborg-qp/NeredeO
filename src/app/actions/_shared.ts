// Sade: Bütün form işlemlerinin ortak yardımcıları; yetki kontrolü, form verisi okuma, hata yönlendirme ve sayfa tazeleme.
// Teknik: requireActor/adminActor/inventoryActor kapıları; str/parse* FormData dönüşümleri; runAction ServiceError kodunu ?error= sorgusuna çevirir; revalidate* ilgili sayfaları tazeler; imageFromForm yükleme servisine yazar.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApprovalPolicy, getActor, requirePermission, type Actor, type Permission } from "@/services/authorization";
import { isServiceError } from "@/services/errors";
import { saveUploadedImage } from "@/services/upload.service";

/** FormData -> actor -> service -> revalidate/redirect akışının ortak parçaları. */
export async function requireActor(permission: Permission = "catalog:manage") {
  const actor = await getActor();
  requirePermission(actor, permission);
  return actor;
}

/** Mevcut domain action'larının kullandığı kısa ad; yetki kontrolü aynıdır. */
export const adminActor = requireActor;

/**
 * Envanter action'ları için ortak kapı: USER "Onaya Gönder" moduna yönlendirilir,
 * yönetici ise normal doğrudan işleme devam eder.
 */
export async function inventoryActor(permission: Permission): Promise<{ actor: Actor; propose: boolean }> {
  const actor = await getActor();
  if (actor && ApprovalPolicy.requiresApproval(actor, permission)) return { actor, propose: true };
  requirePermission(actor, permission);
  return { actor, propose: false };
}

export function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function strOrNull(formData: FormData, key: string): string | null {
  return str(formData, key) || null;
}

export function parsePositiveInt(value: FormDataEntryValue | null): number | null {
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseNullableInt(value: FormDataEntryValue | null): number | null | undefined {
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : undefined;
}

export function parseNonNegativeInt(value: FormDataEntryValue | null, fallback = 0): number {
  if (value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : fallback;
}

export function parseIdList(formData: FormData, key: string): number[] {
  return formData
    .getAll(key)
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);
}

export function redirectWithError(pathname: string, code = "invalid"): never {
  redirect(`${pathname}?error=${encodeURIComponent(code)}`);
}

export async function runAction<T>(errorPath: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isServiceError(error)) redirectWithError(errorPath, error.code);
    throw error;
  }
}

export async function imageFromForm(formData: FormData, errorPath: string): Promise<string | null> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return null;
  const result = await saveUploadedImage(file);
  if (!result || !result.ok) redirectWithError(errorPath, "upload");
  return result.imagePath;
}

export const removeImageRequested = (formData: FormData) => formData.get("removeImage") === "on";

export function revalidateItemSurfaces(id?: number) {
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/items/new");
  if (id) revalidatePath(`/items/${id}`);
}

export function revalidateDeviceSurfaces(id?: number) {
  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath("/admin/devices");
  if (id) {
    revalidatePath(`/devices/${id}`);
    revalidatePath("/devices/[id]", "page");
    revalidatePath(`/admin/devices/${id}/edit`);
  }
}

export function revalidateConsumableSurfaces(id?: number) {
  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath("/admin/consumables");
  if (id) {
    revalidatePath(`/consumables/${id}`);
    revalidatePath("/consumables/[id]", "page");
  }
}

export function revalidateRequestSurfaces() {
  revalidatePath("/");
  revalidatePath("/requests");
  revalidatePath("/admin/requests");
  revalidatePath("/admin/audit");
}

export function revalidateUserSurfaces() {
  revalidatePath("/admin");
}

export function revalidateCatalogSurfaces() {
  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath("/admin");
  revalidatePath("/admin/areas");
  revalidatePath("/admin/statuses");
  revalidatePath("/admin/items/new");
  revalidatePath("/admin/devices/new");
  revalidatePath("/admin/consumables/new");
}
