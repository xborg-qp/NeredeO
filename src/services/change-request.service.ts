// Sade: Öğrenci taleplerini PENDING olarak tutar; öğretmen onaylayınca gerçek kaydı yazar, görseli de güvenle temizler.
// Teknik: createChangeRequest canlı tabloya yazmaz; approveChangeRequest → applyRequest entity/operation'a göre item/device/consumable servisini çağırır; cleanupOrphanImage dosyayı yalnızca hiçbir canlı kayıt/PENDING talep kullanmıyorsa siler (çoklu oturum güvenli); P2025 → STALE_TARGET; eski adminId/submitterId filtreleri korunur.
import { Prisma, PrismaClient, type ChangeRequest, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteUploadFile, isSafeUploadPath } from "@/lib/upload";
import { can, requirePermission, type Actor } from "./authorization";
import * as consumableService from "./consumable.service";
import * as deviceService from "./device.service";
import { isServiceError, ServiceError } from "./errors";
import * as itemService from "./item.service";

export type ChangeEntity = "ITEM" | "DEVICE" | "CONSUMABLE" | "DEVICE_ISSUE";
export type ChangeOperation = "CREATE" | "UPDATE" | "DELETE" | "STOCK_ADJUST" | "ISSUE_REPORT";
export type ChangeStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export type ChangeInput = {
  entity: ChangeEntity;
  operation: ChangeOperation;
  targetId?: number | null;
  payload: Record<string, unknown>;
  imagePath?: string | null;
  note?: string | null;
};

export type ChangeRequestWithUsers = ChangeRequest & { createdBy: User; approvedBy: User | null };

export type AuditFilters = {
  /** Yeni filtre adları; adminId/submitterId geriye uyumluluk için korunur. */
  reviewerId?: number;
  requesterId?: number;
  adminId?: number;
  submitterId?: number;
  entity?: ChangeEntity;
  status?: ChangeStatus;
};

const ENTITIES: ChangeEntity[] = ["ITEM", "DEVICE", "CONSUMABLE", "DEVICE_ISSUE"];
const OPERATIONS: ChangeOperation[] = ["CREATE", "UPDATE", "DELETE", "STOCK_ADJUST", "ISSUE_REPORT"];
const AUDIT_STATUSES: ChangeStatus[] = ["APPROVED", "REJECTED", "CANCELLED"];

function validateInput(input: ChangeInput): void {
  if (!ENTITIES.includes(input.entity) || !OPERATIONS.includes(input.operation)) throw new ServiceError("invalid");
  if (
    input.operation !== "CREATE" &&
    (!Number.isInteger(input.targetId) || (input.targetId ?? 0) <= 0)
  ) {
    throw new ServiceError("target");
  }
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) {
    throw new ServiceError("invalid");
  }
}

function parsePayload(request: ChangeRequest): Record<string, unknown> {
  const parsed: unknown = JSON.parse(request.payload);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function requireTarget<T>(value: T | null | undefined): T {
  if (!value) throw new ServiceError("STALE_TARGET");
  return value;
}

function numericDelta(payload: Record<string, unknown>): number {
  const delta = Number(payload.delta);
  if (!Number.isFinite(delta)) throw new ServiceError("invalid");
  return delta;
}

function translateApprovalError(error: unknown): never {
  if (isServiceError(error)) throw error;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    throw new ServiceError("STALE_TARGET");
  }
  throw error;
}

/** USER talebi: canlı tabloya yazmaz, PENDING ChangeRequest oluşturur. */
export async function createChangeRequest(
  actor: Actor,
  input: ChangeInput,
  client: PrismaClient = prisma
): Promise<ChangeRequest> {
  requirePermission(actor, "inventory:propose");
  validateInput(input);
  return client.changeRequest.create({
    data: {
      entityType: input.entity,
      operation: input.operation,
      targetId: input.targetId ?? null,
      payload: JSON.stringify(input.payload),
      imagePath: input.imagePath ?? null,
      status: "PENDING",
      note: input.note ?? null,
      createdById: actor.id,
    },
  });
}

export async function listMyRequests(actorId: number, client: PrismaClient = prisma): Promise<ChangeRequestWithUsers[]> {
  return client.changeRequest.findMany({
    where: { createdById: actorId },
    include: { createdBy: true, approvedBy: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function listPendingRequests(client: PrismaClient = prisma): Promise<ChangeRequestWithUsers[]> {
  return client.changeRequest.findMany({
    where: { status: "PENDING" },
    include: { createdBy: true, approvedBy: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function listAuditRequests(
  filters: AuditFilters = {},
  client: PrismaClient = prisma
): Promise<ChangeRequestWithUsers[]> {
  const reviewerId = filters.reviewerId ?? filters.adminId;
  const requesterId = filters.requesterId ?? filters.submitterId;
  return client.changeRequest.findMany({
    where: {
      status: filters.status ?? { in: AUDIT_STATUSES },
      ...(reviewerId !== undefined ? { approvedById: reviewerId } : {}),
      ...(requesterId !== undefined ? { createdById: requesterId } : {}),
      ...(filters.entity !== undefined ? { entityType: filters.entity } : {}),
    },
    include: { createdBy: true, approvedBy: true },
    orderBy: { updatedAt: "desc" },
  });
}

async function loadRequest(id: number, client: PrismaClient): Promise<ChangeRequest> {
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError("invalid");
  const request = await client.changeRequest.findUnique({ where: { id } });
  if (!request) throw new ServiceError("NOT_FOUND");
  return request;
}

/**
 * Yalnızca hiçbir canlı kayıt ve hiçbir PENDING talep kullanmıyorsa diskteki dosyayı siler.
 * Çoklu oturumda aynı dosyanın başka bir talep tarafından hâlâ beklenmesi korunur.
 */
export async function cleanupOrphanImage(imagePath: string | null, client: PrismaClient = prisma): Promise<void> {
  if (!isSafeUploadPath(imagePath)) return;
  const [items, devices, consumables, requests] = await Promise.all([
    client.item.count({ where: { imagePath } }),
    client.device.count({ where: { imagePath } }),
    client.consumable.count({ where: { imagePath } }),
    client.changeRequest.count({ where: { imagePath, status: "PENDING" } }),
  ]);
  if (items + devices + consumables + requests === 0) await deleteUploadFile(imagePath);
}

export async function cancelChangeRequest(
  actor: Actor,
  id: number,
  client: PrismaClient = prisma
): Promise<void> {
  const request = await loadRequest(id, client);
  if (request.status !== "PENDING") throw new ServiceError("INVALID_STATE");
  if (request.createdById !== actor.id && !can(actor, "approval:manage")) throw new ServiceError("FORBIDDEN");
  await client.changeRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  await cleanupOrphanImage(request.imagePath, client);
}

export async function rejectChangeRequest(
  actor: Actor,
  id: number,
  note: string,
  client: PrismaClient = prisma
): Promise<void> {
  requirePermission(actor, "approval:manage");
  const request = await loadRequest(id, client);
  if (request.status !== "PENDING") throw new ServiceError("INVALID_STATE");
  await client.changeRequest.update({
    where: { id },
    data: { status: "REJECTED", note: note || null, approvedById: actor.id, approvedAt: new Date() },
  });
  await cleanupOrphanImage(request.imagePath, client);
}

async function applyRequest(request: ChangeRequest, actor: Actor, client: PrismaClient): Promise<number> {
  const payload = parsePayload(request);
  const stagedImage = request.imagePath ?? null;
  const targetId = request.targetId as number;
  const ownership = { createdById: request.createdById, approvedById: actor.id };
  const approver = { approvedById: actor.id };

  if (request.entityType === "ITEM") {
    if (request.operation === "CREATE") {
      const row = await itemService.createItem({ ...payload, imagePath: stagedImage, ...ownership }, client);
      return row.id;
    }
    if (request.operation === "STOCK_ADJUST") {
      const current = requireTarget(await itemService.getItem(targetId, client));
      await itemService.updateItem(
        targetId,
        { quantityAvailable: current.quantityAvailable + numericDelta(payload), ...approver },
        client
      );
      return targetId;
    }
    const existing = requireTarget(
      await client.item.findUnique({ where: { id: targetId }, select: { imagePath: true } })
    );
    if (request.operation === "DELETE") {
      await itemService.deleteItem(targetId, client, { skipImageCleanup: true });
      await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
    if (request.operation === "UPDATE") {
      const nextImage = stagedImage ?? (payload.removeImage === true
        ? null
        : typeof payload.imagePath === "string" ? payload.imagePath : existing.imagePath);
      await itemService.updateItem(
        targetId,
        { ...payload, ...(stagedImage ? { imagePath: stagedImage } : {}), ...approver },
        client
      );
      if (existing.imagePath && existing.imagePath !== nextImage) await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
  }

  if (request.entityType === "DEVICE") {
    if (request.operation === "CREATE") {
      const row = await deviceService.createDevice({ ...payload, imagePath: stagedImage, ...ownership }, client);
      return row.id;
    }
    const existing = requireTarget(
      await client.device.findUnique({ where: { id: targetId }, select: { imagePath: true } })
    );
    if (request.operation === "DELETE") {
      await deviceService.deleteDevice(targetId, client, { skipImageCleanup: true });
      await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
    if (request.operation === "UPDATE") {
      const nextImage = stagedImage ?? (payload.removeImage === true
        ? null
        : typeof payload.imagePath === "string" ? payload.imagePath : existing.imagePath);
      await deviceService.updateDevice(
        targetId,
        { ...payload, ...(stagedImage ? { imagePath: stagedImage } : {}), ...approver },
        client
      );
      if (existing.imagePath && existing.imagePath !== nextImage) await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
  }

  if (request.entityType === "CONSUMABLE") {
    if (request.operation === "CREATE") {
      const row = await consumableService.createConsumable({ ...payload, imagePath: stagedImage, ...ownership }, client);
      return row.id;
    }
    if (request.operation === "STOCK_ADJUST") {
      const current = requireTarget(await consumableService.getConsumable(targetId, client));
      await consumableService.updateConsumable(
        targetId,
        { stockQty: current.stockQty + numericDelta(payload), ...approver },
        client
      );
      return targetId;
    }
    const existing = requireTarget(
      await client.consumable.findUnique({ where: { id: targetId }, select: { imagePath: true } })
    );
    if (request.operation === "DELETE") {
      await consumableService.deleteConsumable(targetId, client, { skipImageCleanup: true });
      await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
    if (request.operation === "UPDATE") {
      const nextImage = stagedImage ?? (payload.removeImage === true
        ? null
        : typeof payload.imagePath === "string" ? payload.imagePath : existing.imagePath);
      await consumableService.updateConsumable(
        targetId,
        { ...payload, ...(stagedImage ? { imagePath: stagedImage } : {}), ...approver },
        client
      );
      if (existing.imagePath && existing.imagePath !== nextImage) await cleanupOrphanImage(existing.imagePath, client);
      return targetId;
    }
  }

  if (request.entityType === "DEVICE_ISSUE" && request.operation === "ISSUE_REPORT") {
    requireTarget(await client.device.findUnique({ where: { id: targetId }, select: { id: true } }));
    const title = String(payload.title ?? "").trim();
    if (!title) throw new ServiceError("issue_invalid");
    const issue = await deviceService.createDeviceIssue(
      targetId,
      {
        title,
        description: typeof payload.description === "string" ? payload.description : null,
        status: typeof payload.status === "string" ? payload.status : "OPEN",
        ...ownership,
      },
      client
    );
    return issue.id;
  }

  throw new ServiceError("invalid");
}

export async function approveChangeRequest(
  actor: Actor,
  id: number,
  client: PrismaClient = prisma
): Promise<{ entityId: number }> {
  requirePermission(actor, "approval:manage");
  const request = await loadRequest(id, client);
  if (request.status !== "PENDING") throw new ServiceError("INVALID_STATE");

  let entityId: number;
  try {
    entityId = await applyRequest(request, actor, client);
  } catch (error) {
    translateApprovalError(error);
    throw error;
  }
  await client.changeRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedById: actor.id, approvedAt: new Date(), note: null },
  });
  return { entityId };
}
