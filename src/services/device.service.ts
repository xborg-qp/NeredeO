// Sade: Cihazları, uyumlu sarfları ve arıza kayıtlarını yönetir; görsel değişince eski dosyayı siler.
// Teknik: listDevices tip/arama filtresi; getCompatibleConsumables doğrudan bağlantı ∪ malzeme etiketi birleşimi (id ile tekilleşir); create/update/deleteDevice alan doğrulaması + relationWrites; updateDevice satır 223'te deleteUploadFile ile örnek doğru temizliği gösterir (Task 7 referansı); arıza (issue) fonksiyonları ayrı.
import { PrismaClient, type Consumable, type Device, type DeviceIssue } from "@prisma/client";
import { CONTRIBUTOR_SELECT, type ContributorRef } from "@/lib/contributor";
import {
  DEVICE_TYPE_FILTERS,
  DEVICE_TYPES,
  DEVICE_ISSUE_STATUSES,
  MATERIAL_TAGS,
  OPERATIONAL_STATUSES,
} from "@/lib/domain";
import { deleteUploadFile } from "@/lib/upload";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./errors";

export type DeviceInput = {
  name?: string;
  deviceType?: string;
  brand?: string | null;
  model?: string | null;
  areaId?: number | null;
  locationNote?: string | null;
  specifications?: string | null;
  capabilities?: string | null;
  operationalStatus?: string;
  imagePath?: string | null;
  supportedMaterials?: string[];
  consumableIds?: number[];
  removeImage?: boolean;
  createdById?: number | null;
  approvedById?: number | null;
};

export type DeviceListItem = Device & {
  area: { name: string } | null;
  _count: { issues: number };
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

export type DeviceDetail = Device & {
  area: { name: string } | null;
  issues: DeviceIssue[];
  supportedMaterials: Array<{ materialTag: string }>;
  compatibleConsumables: Consumable[];
  directConsumableIds: number[];
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

function typeFilter(types: readonly string[]): string[] {
  if (types.length === 0) return [...DEVICE_TYPES];
  return [...types];
}

export async function listDevices(
  filters: { type?: string; search?: string } = {},
  client: PrismaClient = prisma
): Promise<DeviceListItem[]> {
  const types = filters.type && filters.type in DEVICE_TYPE_FILTERS
    ? typeFilter(DEVICE_TYPE_FILTERS[filters.type as keyof typeof DEVICE_TYPE_FILTERS])
    : filters.type && DEVICE_TYPES.has(filters.type)
      ? [filters.type]
      : [...DEVICE_TYPES];

  const search = filters.search?.trim().toLowerCase();
  const rows = await client.device.findMany({
    where: {
      deviceType: { in: types },
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { brand: { contains: search } },
              { model: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      area: { select: { name: true } },
      _count: { select: { issues: true } },
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
    orderBy: [{ deviceType: "asc" }, { name: "asc" }],
  });
  return rows;
}

/**
 * Hibrit uyumluluk: doğrudan DeviceConsumable bağlantıları ∪ DeviceSupportedMaterial
 * etiket eşleşmeleri. Tekilleştirme consumable.id üzerinden yapılır.
 */
export async function getCompatibleConsumables(
  deviceId: number,
  client: PrismaClient = prisma
): Promise<Consumable[]> {
  const [direct, tags] = await Promise.all([
    client.deviceConsumable.findMany({
      where: { deviceId },
      include: { consumable: true },
      orderBy: { consumable: { name: "asc" } },
    }),
    client.deviceSupportedMaterial.findMany({
      where: { deviceId },
      select: { materialTag: true },
    }),
  ]);

  const materialTags = tags.map((row) => row.materialTag);
  const byTag = materialTags.length
    ? await client.consumable.findMany({ where: { materialTag: { in: materialTags } } })
    : [];

  const merged = new Map<number, Consumable>();
  for (const row of direct) merged.set(row.consumable.id, row.consumable);
  for (const row of byTag) if (!merged.has(row.id)) merged.set(row.id, row);

  return [...merged.values()].sort((a, b) => a.name.localeCompare(b.name, "tr"));
}

export async function getDevice(id: number, client: PrismaClient = prisma): Promise<DeviceDetail | null> {
  const device = await client.device.findUnique({
    where: { id },
    include: {
      area: { select: { name: true } },
      issues: { orderBy: { createdAt: "desc" } },
      supportedMaterials: { orderBy: { materialTag: "asc" } },
      createdBy: { select: CONTRIBUTOR_SELECT },
      approvedBy: { select: CONTRIBUTOR_SELECT },
    },
  });
  if (!device) return null;
  const directLinks = await client.deviceConsumable.findMany({
    where: { deviceId: id },
    select: { consumableId: true },
    orderBy: { consumableId: "asc" },
  });
  return {
    ...device,
    compatibleConsumables: await getCompatibleConsumables(id, client),
    directConsumableIds: directLinks.map((link) => link.consumableId),
  };
}

function validateDeviceInput(input: DeviceInput, creating: boolean) {
  if (creating && !input.name?.trim()) throw new ServiceError("name_required");
  if (input.name !== undefined && !input.name.trim()) throw new ServiceError("name_required");
  if (input.deviceType !== undefined && !DEVICE_TYPES.has(input.deviceType)) throw new ServiceError("invalid");
  if (input.operationalStatus !== undefined && !OPERATIONAL_STATUSES.has(input.operationalStatus)) {
    throw new ServiceError("invalid");
  }
  const tags = input.supportedMaterials ?? [];
  if (tags.some((tag) => !MATERIAL_TAGS.has(tag))) throw new ServiceError("invalid");
  if (input.consumableIds?.some((id) => !Number.isInteger(id) || id <= 0)) throw new ServiceError("invalid");
}

function relationWrites(input: DeviceInput, replacing = false) {
  return {
    ...(input.supportedMaterials
      ? {
          supportedMaterials: {
            ...(replacing ? { deleteMany: {} } : {}),
            create: [...new Set(input.supportedMaterials)].map((materialTag) => ({ materialTag })),
          },
        }
      : {}),
    ...(input.consumableIds
      ? {
          consumables: {
            ...(replacing ? { deleteMany: {} } : {}),
            create: [...new Set(input.consumableIds)].map((consumableId) => ({ consumableId })),
          },
        }
      : {}),
  };
}

export async function createDevice(input: DeviceInput, client: PrismaClient = prisma): Promise<Device> {
  validateDeviceInput(input, true);
  const device = await client.device.create({
    data: {
      name: input.name!.trim(),
      deviceType: input.deviceType ?? "COMPUTER",
      brand: input.brand ?? null,
      model: input.model ?? null,
      areaId: input.areaId ?? null,
      locationNote: input.locationNote ?? null,
      specifications: input.specifications ?? null,
      capabilities: input.capabilities ?? null,
      operationalStatus: input.operationalStatus ?? "ACTIVE",
      imagePath: input.imagePath ?? null,
      createdById: input.createdById ?? null,
      approvedById: input.approvedById ?? null,
      ...relationWrites(input),
    },
  });
  return device;
}

export async function updateDevice(id: number, input: DeviceInput, client: PrismaClient = prisma): Promise<Device> {
  validateDeviceInput(input, false);
  const existing = await client.device.findUnique({ where: { id }, select: { imagePath: true } });
  if (!existing) throw new ServiceError("notfound");

  const nextImagePath = input.removeImage ? null : input.imagePath !== undefined ? input.imagePath : existing.imagePath;
  const device = await client.device.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.deviceType !== undefined ? { deviceType: input.deviceType } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.model !== undefined ? { model: input.model } : {}),
      ...(input.areaId !== undefined ? { areaId: input.areaId } : {}),
      ...(input.locationNote !== undefined ? { locationNote: input.locationNote } : {}),
      ...(input.specifications !== undefined ? { specifications: input.specifications } : {}),
      ...(input.capabilities !== undefined ? { capabilities: input.capabilities } : {}),
      ...(input.operationalStatus !== undefined ? { operationalStatus: input.operationalStatus } : {}),
      imagePath: nextImagePath,
      ...(input.approvedById !== undefined ? { approvedById: input.approvedById } : {}),
      ...relationWrites(input, true),
    },
  });
  if (existing.imagePath && existing.imagePath !== nextImagePath) await deleteUploadFile(existing.imagePath);
  return device;
}

export async function deleteDevice(
  id: number,
  client: PrismaClient = prisma,
  options: { skipImageCleanup?: boolean } = {}
): Promise<void> {
  const existing = await client.device.findUnique({ where: { id }, select: { imagePath: true } });
  if (!existing) throw new ServiceError("notfound");
  await client.device.delete({ where: { id } });
  if (!options.skipImageCleanup) await deleteUploadFile(existing.imagePath);
}

export type DeviceIssueInput = {
  title: string;
  description?: string | null;
  status?: string;
  createdById?: number | null;
  approvedById?: number | null;
};

export async function createDeviceIssue(
  deviceId: number,
  input: DeviceIssueInput,
  client: PrismaClient = prisma
): Promise<DeviceIssue> {
  if (!input.title?.trim() || (input.status && !DEVICE_ISSUE_STATUSES.has(input.status))) {
    throw new ServiceError("issue_invalid");
  }
  const device = await client.device.findUnique({ where: { id: deviceId }, select: { id: true } });
  if (!device) throw new ServiceError("notfound");
  return client.deviceIssue.create({
    data: {
      deviceId,
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? "OPEN",
      createdById: input.createdById ?? null,
      approvedById: input.approvedById ?? null,
    },
  });
}

export async function updateDeviceIssueStatus(
  issueId: number,
  deviceId: number,
  status: string,
  client: PrismaClient = prisma
): Promise<DeviceIssue> {
  if (!DEVICE_ISSUE_STATUSES.has(status)) throw new ServiceError("issue_invalid");
  const issue = await client.deviceIssue.findUnique({ where: { id: issueId }, select: { deviceId: true } });
  if (!issue || issue.deviceId !== deviceId) throw new ServiceError("notfound");
  return client.deviceIssue.update({ where: { id: issueId }, data: { status } });
}

export async function deleteDeviceIssue(
  issueId: number,
  deviceId: number,
  client: PrismaClient = prisma
): Promise<void> {
  const issue = await client.deviceIssue.findUnique({ where: { id: issueId }, select: { deviceId: true } });
  if (!issue || issue.deviceId !== deviceId) throw new ServiceError("notfound");
  await client.deviceIssue.delete({ where: { id: issueId } });
}
