// Sade: Sarf malzemelerini ve cihaz bağlantılarını yönetir; görsel değişince eski dosyayı siler.
// Teknik: validate tip/birim/malzeme etiketi/stok doğrular; deviceLinks cihazları tekilleştirip ekler (replacing=true ise önce siler); listConsumables/getConsumable katkı sahibi + bağlı cihazlarla getirir; updateConsumable satır 131'de deleteUploadFile ile doğru temizliği yapar (Task 7 referansı).
import { PrismaClient, type Consumable, type Device } from "@prisma/client";
import { CONTRIBUTOR_SELECT, type ContributorRef } from "@/lib/contributor";
import { CONSUMABLE_TYPES, CONSUMABLE_UNITS, MATERIAL_TAGS } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { deleteUploadFile } from "@/lib/upload";
import { ServiceError } from "./errors";

export type ConsumableInput = {
  name?: string;
  consumableType?: string;
  unit?: string;
  materialTag?: string | null;
  color?: string | null;
  brand?: string | null;
  model?: string | null;
  stockQty?: number;
  notes?: string | null;
  imagePath?: string | null;
  deviceIds?: number[];
  removeImage?: boolean;
  createdById?: number | null;
  approvedById?: number | null;
};

export type ConsumableWithContributors = Consumable & {
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

export type ConsumableDetail = ConsumableWithContributors & { devices: Device[] };

function validate(input: ConsumableInput, creating: boolean) {
  if ((creating || input.name !== undefined) && !input.name?.trim()) throw new ServiceError("name_required");
  if (input.consumableType !== undefined && !CONSUMABLE_TYPES.has(input.consumableType)) throw new ServiceError("invalid");
  if (input.unit !== undefined && !CONSUMABLE_UNITS.has(input.unit)) throw new ServiceError("invalid");
  if (input.materialTag && !MATERIAL_TAGS.has(input.materialTag)) throw new ServiceError("invalid");
  if (input.stockQty !== undefined && (!Number.isFinite(input.stockQty) || input.stockQty < 0)) {
    throw new ServiceError("invalid");
  }
  if (input.deviceIds?.some((id) => !Number.isInteger(id) || id <= 0)) throw new ServiceError("invalid");
}

function deviceLinks(deviceIds?: number[], replacing = false) {
  if (!deviceIds) return {};
  return {
    devices: {
      ...(replacing ? { deleteMany: {} } : {}),
      create: [...new Set(deviceIds)].map((deviceId) => ({ deviceId })),
    },
  };
}

export async function listConsumables(client: PrismaClient = prisma): Promise<ConsumableWithContributors[]> {
  return client.consumable.findMany({
    include: {
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
    orderBy: { name: "asc" },
  });
}

export async function getConsumable(id: number, client: PrismaClient = prisma): Promise<ConsumableDetail | null> {
  const consumable = await client.consumable.findUnique({
    where: { id },
    include: {
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
  });
  if (!consumable) return null;
  const links = await client.deviceConsumable.findMany({
    where: { consumableId: id },
    include: { device: true },
    orderBy: { device: { name: "asc" } },
  });
  return { ...consumable, devices: links.map((link) => link.device) };
}

export async function createConsumable(
  input: ConsumableInput,
  client: PrismaClient = prisma
): Promise<Consumable> {
  validate(input, true);
  return client.consumable.create({
    data: {
      name: input.name!.trim(),
      consumableType: input.consumableType ?? "GENERAL",
      unit: input.unit ?? "ADET",
      materialTag: input.materialTag ?? null,
      color: input.color ?? null,
      brand: input.brand ?? null,
      model: input.model ?? null,
      stockQty: input.stockQty ?? 0,
      notes: input.notes ?? null,
      imagePath: input.imagePath ?? null,
      createdById: input.createdById ?? null,
      approvedById: input.approvedById ?? null,
      ...deviceLinks(input.deviceIds),
    },
  });
}

export async function updateConsumable(
  id: number,
  input: Partial<ConsumableInput>,
  client: PrismaClient = prisma
): Promise<Consumable> {
  const existing = await client.consumable.findUnique({ where: { id } });
  if (!existing) throw new ServiceError("notfound");
  validate(input, false);

  const nextImagePath = input.removeImage ? null : input.imagePath !== undefined ? input.imagePath : existing.imagePath;
  const updated = await client.consumable.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.consumableType !== undefined ? { consumableType: input.consumableType } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.materialTag !== undefined ? { materialTag: input.materialTag } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.model !== undefined ? { model: input.model } : {}),
      ...(input.stockQty !== undefined ? { stockQty: input.stockQty } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      imagePath: nextImagePath,
      ...(input.approvedById !== undefined ? { approvedById: input.approvedById } : {}),
      ...deviceLinks(input.deviceIds, true),
    },
  });
  if (existing.imagePath && existing.imagePath !== nextImagePath) await deleteUploadFile(existing.imagePath);
  return updated;
}

export async function deleteConsumable(
  id: number,
  client: PrismaClient = prisma,
  options: { skipImageCleanup?: boolean } = {}
): Promise<void> {
  const existing = await client.consumable.findUnique({ where: { id }, select: { imagePath: true } });
  if (!existing) throw new ServiceError("notfound");
  await client.consumable.delete({ where: { id } });
  if (!options.skipImageCleanup) await deleteUploadFile(existing.imagePath);
}
