// Sade: Eşyaları veritabanından okur/yazar; silinen veya değiştirilen görseli temizler; ana sayfa için üç modeli birleştirir.
// Teknik: listItems/getItem CONTRIBUTOR_SELECT ile katkı sahibi getirir; createItem/updateItem alan ve adet doğrular; updateItem ve deleteItem eski resmi deleteUploadFile ile siler (aynı yol korununca silmez; skipImageCleanup onay akışı için); listInventory eşya+cihaz+sarfı tek listeye indirger.
import { PrismaClient, type Item } from "@prisma/client";
import { CONTRIBUTOR_SELECT, type ContributorRef } from "@/lib/contributor";
import { CONSUMABLE_TYPE_LABELS_FULL, CONSUMABLE_UNIT_LABELS, DEVICE_TYPE_LABELS_FULL, getLabel } from "@/lib/domain";
import { deleteUploadFile } from "@/lib/upload";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./errors";

export type ItemInput = {
  name?: string;
  category?: string | null;
  areaId?: number;
  locationNote?: string | null;
  quantityTotal?: number;
  quantityAvailable?: number;
  status?: string;
  description?: string | null;
  imagePath?: string | null;
  removeImage?: boolean;
  createdById?: number | null;
  approvedById?: number | null;
};

export type ItemWithArea = Item & {
  area: { id: number; name: string };
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

export type InventoryEntry = {
  kind: "item" | "device" | "consumable";
  id: number;
  name: string;
  subtitle: string;
  areaName: string | null;
  imagePath: string | null;
  href: string;
  status?: string;
  quantityAvailable?: number;
  quantityTotal?: number;
  stockQty?: number;
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

function isValidStatusKey(key: string) {
  return /^[a-z0-9_]{1,40}$/.test(key);
}

async function validateArea(client: PrismaClient, areaId: number) {
  if (!Number.isInteger(areaId) || areaId <= 0) throw new ServiceError("area");
  const area = await client.area.findUnique({ where: { id: areaId }, select: { id: true } });
  if (!area) throw new ServiceError("area");
}

export async function listItems(client: PrismaClient = prisma): Promise<ItemWithArea[]> {
  return client.item.findMany({
    include: {
      area: { select: { id: true, name: true } },
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
    orderBy: { name: "asc" },
  });
}

export async function getItem(id: number, client: PrismaClient = prisma): Promise<ItemWithArea | null> {
  return client.item.findUnique({
    where: { id },
    include: {
      area: { select: { id: true, name: true } },
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
  });
}

export async function createItem(input: ItemInput, client: PrismaClient = prisma): Promise<Item> {
  const name = input.name?.trim();
  const status = input.status ?? "calisiyor";
  const quantityTotal = input.quantityTotal ?? 1;
  const quantityAvailable = input.quantityAvailable ?? 1;
  if (!name || !isValidStatusKey(status)) throw new ServiceError("invalid");
  if (input.areaId === undefined) throw new ServiceError("area");
  await validateArea(client, input.areaId);
  if (quantityAvailable > quantityTotal || quantityTotal < 0 || quantityAvailable < 0) {
    throw new ServiceError("quantity");
  }

  return client.item.create({
    data: {
      name,
      category: input.category ?? null,
      areaId: input.areaId,
      locationNote: input.locationNote ?? null,
      quantityTotal,
      quantityAvailable,
      status,
      description: input.description ?? null,
      imagePath: input.imagePath ?? null,
      createdById: input.createdById ?? null,
      approvedById: input.approvedById ?? null,
    },
  });
}

export async function updateItem(
  id: number,
  input: Partial<ItemInput>,
  client: PrismaClient = prisma
): Promise<Item> {
  const existing = await client.item.findUnique({ where: { id } });
  if (!existing) throw new ServiceError("notfound");

  const name = input.name !== undefined ? input.name.trim() : existing.name;
  const areaId = input.areaId !== undefined ? input.areaId : existing.areaId;
  const status = input.status ?? existing.status;
  const quantityTotal = input.quantityTotal ?? existing.quantityTotal;
  const quantityAvailable = input.quantityAvailable ?? existing.quantityAvailable;
  if (!name || !isValidStatusKey(status)) throw new ServiceError("invalid");
  await validateArea(client, areaId);
  if (quantityAvailable > quantityTotal || quantityTotal < 0 || quantityAvailable < 0) {
    throw new ServiceError("quantity");
  }

  const nextImagePath = input.removeImage ? null : input.imagePath !== undefined ? input.imagePath : existing.imagePath;
  const updated = await client.item.update({
    where: { id },
    data: {
      name,
      category: input.category !== undefined ? input.category : existing.category,
      areaId,
      locationNote: input.locationNote !== undefined ? input.locationNote : existing.locationNote,
      quantityTotal,
      quantityAvailable,
      status,
      description: input.description !== undefined ? input.description : existing.description,
      imagePath: nextImagePath,
      ...(input.approvedById !== undefined ? { approvedById: input.approvedById } : {}),
    },
  });
  if (existing.imagePath && existing.imagePath !== nextImagePath) await deleteUploadFile(existing.imagePath);
  return updated;
}

export async function deleteItem(
  id: number,
  client: PrismaClient = prisma,
  options: { skipImageCleanup?: boolean } = {}
): Promise<void> {
  const existing = await client.item.findUnique({ where: { id }, select: { imagePath: true } });
  if (!existing) throw new ServiceError("notfound");
  await client.item.delete({ where: { id } });
  if (!options.skipImageCleanup) await deleteUploadFile(existing.imagePath);
}

/** Ana sayfa için üç modelden birleşik envanter listesi. */
export async function listInventory(client: PrismaClient = prisma): Promise<InventoryEntry[]> {
  const ownership = {
    createdBy: { select: CONTRIBUTOR_SELECT },
    approvedBy: { select: CONTRIBUTOR_SELECT },
  };
  const [items, devices, consumables] = await Promise.all([
    client.item.findMany({ include: { area: { select: { name: true } }, ...ownership } }),
    client.device.findMany({ include: { area: { select: { name: true } }, ...ownership } }),
    client.consumable.findMany({ include: ownership }),
  ]);

  return [
    ...items.map((row) => ({
      kind: "item" as const,
      id: row.id,
      name: row.name,
      subtitle: `${row.area.name}${row.locationNote ? ` · ${row.locationNote}` : ""}`,
      areaName: row.area.name,
      imagePath: row.imagePath,
      href: `/items/${row.id}`,
      status: row.status,
      quantityAvailable: row.quantityAvailable,
      quantityTotal: row.quantityTotal,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
    ...devices.map((row) => ({
      kind: "device" as const,
      id: row.id,
      name: row.name,
      subtitle: `${getLabel(DEVICE_TYPE_LABELS_FULL, row.deviceType, row.deviceType)}${row.area ? ` · ${row.area.name}` : ""}`,
      areaName: row.area?.name ?? null,
      imagePath: row.imagePath,
      href: `/devices/${row.id}`,
      status: row.operationalStatus,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
    ...consumables.map((row) => ({
      kind: "consumable" as const,
      id: row.id,
      name: row.name,
      subtitle: `${getLabel(CONSUMABLE_TYPE_LABELS_FULL, row.consumableType, row.consumableType)} · ${getLabel(CONSUMABLE_UNIT_LABELS, row.unit, row.unit)}`,
      areaName: null,
      imagePath: row.imagePath,
      href: `/consumables/${row.id}`,
      stockQty: row.stockQty,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name, "tr"));
}
