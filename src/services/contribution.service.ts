// Sade: Bir kişinin eklediği/onayladığı eşya, cihaz ve sarfları tek geçmiş listesinde toplar.
// Teknik: listPersonContributions requesterId/reviewerId/personId+role filtrelerini where koşuluna çevirir; üç tabloyu paralel okur, OWNERSHIP ortak select'iyle katkı sahibini getirir; createdAt'e göre tersten, ada göre tr sıralar; denetim detayında kullanılır.
import { PrismaClient } from "@prisma/client";
import { CONTRIBUTOR_SELECT, type ContributorRef } from "@/lib/contributor";
import { prisma } from "@/lib/prisma";

export type ContributionKind = "ITEM" | "DEVICE" | "CONSUMABLE";
export type ContributionRole = "requester" | "reviewer";

export type ContributionFilters = {
  requesterId?: number;
  reviewerId?: number;
  personId?: number;
  role?: ContributionRole;
};

export type Contribution = {
  kind: ContributionKind;
  id: number;
  name: string;
  href: string;
  createdAt: Date;
  createdBy: ContributorRef | null;
  approvedBy: ContributorRef | null;
};

const OWNERSHIP = {
  createdBy: { select: CONTRIBUTOR_SELECT },
  approvedBy: { select: CONTRIBUTOR_SELECT },
} as const;

/** Three inventory tables unified by creator/approver ownership, for audit drill-down. */
export async function listPersonContributions(
  filters: ContributionFilters = {},
  client: PrismaClient = prisma
): Promise<Contribution[]> {
  const requesterId = filters.requesterId ?? (filters.role === "reviewer" ? undefined : filters.personId);
  const reviewerId = filters.reviewerId ?? (filters.role === "reviewer" ? filters.personId : undefined);
  const where = {
    ...(requesterId !== undefined ? { createdById: requesterId } : {}),
    ...(reviewerId !== undefined ? { approvedById: reviewerId } : {}),
  };

  const [items, devices, consumables] = await Promise.all([
    client.item.findMany({ where, include: OWNERSHIP, orderBy: { createdAt: "desc" } }),
    client.device.findMany({ where, include: OWNERSHIP, orderBy: { createdAt: "desc" } }),
    client.consumable.findMany({ where, include: OWNERSHIP, orderBy: { createdAt: "desc" } }),
  ]);

  const rows: Contribution[] = [
    ...items.map((row) => ({
      kind: "ITEM" as const,
      id: row.id,
      name: row.name,
      href: `/items/${row.id}`,
      createdAt: row.createdAt,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
    ...devices.map((row) => ({
      kind: "DEVICE" as const,
      id: row.id,
      name: row.name,
      href: `/devices/${row.id}`,
      createdAt: row.createdAt,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
    ...consumables.map((row) => ({
      kind: "CONSUMABLE" as const,
      id: row.id,
      name: row.name,
      href: `/consumables/${row.id}`,
      createdAt: row.createdAt,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
    })),
  ];

  return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.name.localeCompare(b.name, "tr"));
}
