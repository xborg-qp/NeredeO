// Sade: Kimin ne yapabileceğini rol bazında belirler (RBAC = yetkiyi role bağlama); USER önerir, ADMIN onaylar, SUPER_ADMIN her şeyi yapar.
// Teknik: Role/Actor/Permission tipleri ve ROLE_PERMISSIONS kümeleri; can() kontrol eder, requirePermission() yetki yoksa ServiceError("FORBIDDEN") fırlatır.
// canManageUser ADMIN'ın yalnızca USER'ı yönetmesini sağlar; ApprovalPolicy USER işlemlerinin onaya gitmesini zorunlu kılar.
import { getActor as getSessionActor } from "@/lib/auth";
import { ServiceError } from "./errors";

export const ROLES = ["SUPER_ADMIN", "ADMIN", "USER"] as const;
export type Role = (typeof ROLES)[number];

export type Actor = { id: number; role: Role; displayName: string };

export type Permission =
  | "inventory:read"
  | "inventory:propose"
  | "item:manage"
  | "device:manage"
  | "consumable:manage"
  | "catalog:manage"
  | "user:manage"
  | "approval:manage"
  | "audit:read"
  | "admin:access"
  | "super:manage";

const ALL_PERMISSIONS: Permission[] = [
  "inventory:read",
  "inventory:propose",
  "item:manage",
  "device:manage",
  "consumable:manage",
  "catalog:manage",
  "user:manage",
  "approval:manage",
  "audit:read",
  "admin:access",
  "super:manage",
];

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  SUPER_ADMIN: new Set(ALL_PERMISSIONS),
  ADMIN: new Set<Permission>([
    "inventory:read",
    "item:manage",
    "device:manage",
    "consumable:manage",
    "catalog:manage",
    "user:manage",
    "approval:manage",
    "audit:read",
    "admin:access",
  ]),
  // USER: envanteri okur ve "Onaya Gönder" formlarını kullanır; /admin rotaları kapalıdır.
  USER: new Set<Permission>(["inventory:read", "inventory:propose"]),
};

export function can(actor: Actor | null, permission: Permission): boolean {
  if (permission === "inventory:read") return true;
  if (!actor) return false;
  return ROLE_PERMISSIONS[actor.role].has(permission);
}

export function requirePermission(actor: Actor | null, permission: Permission): asserts actor is Actor {
  if (!can(actor, permission)) throw new ServiceError("FORBIDDEN");
}

/** SUPER_ADMIN ADMIN/USER'ı yönetir; ADMIN yalnızca USER'ı yönetebilir. */
export function canManageUser(actor: Actor | null, target: { id: number; role: string }): boolean {
  if (!actor) return false;
  if (actor.role === "SUPER_ADMIN") return target.role !== "SUPER_ADMIN";
  if (actor.role === "ADMIN") return target.role === "USER";
  return false;
}

export const ApprovalPolicy = {
  requiresApproval(actor: Actor, permission: Permission): boolean {
    return actor.role === "USER" && permission !== "inventory:read";
  },
};

export async function getActor(): Promise<Actor | null> {
  return getSessionActor();
}
