// Sade: Rol yetki matrisini korur.
// Teknik: SUPER_ADMIN her şeyi, ADMIN kullanıcı yönetimi hariç yönetimi, USER okuma+önerme, oturumsuz yalnızca okuma yapabilir.
import { describe, expect, it } from "vitest";
import { ServiceError } from "./errors";
import {
  ApprovalPolicy,
  can,
  canManageUser,
  requirePermission,
  ROLES,
  type Actor,
  type Permission,
} from "./authorization";

const superAdmin: Actor = { id: 1, role: "SUPER_ADMIN", displayName: "Ana Yönetici" };
const admin: Actor = { id: 2, role: "ADMIN", displayName: "Ali" };
const user: Actor = { id: 3, role: "USER", displayName: "Veli" };
const ALL: Permission[] = [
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

describe("authorization rol matrisi", () => {
  it("üç rol tanımlıdır", () => {
    expect(ROLES).toEqual(["SUPER_ADMIN", "ADMIN", "USER"]);
  });

  it("SUPER_ADMIN tüm izinlere sahiptir", () => {
    for (const permission of ALL) expect(can(superAdmin, permission)).toBe(true);
  });

  it("ADMIN kullanıcı yönetimi hariç tüm yönetim izinlerine sahiptir", () => {
    expect(can(admin, "item:manage")).toBe(true);
    expect(can(admin, "device:manage")).toBe(true);
    expect(can(admin, "consumable:manage")).toBe(true);
    expect(can(admin, "catalog:manage")).toBe(true);
    expect(can(admin, "approval:manage")).toBe(true);
    expect(can(admin, "audit:read")).toBe(true);
    expect(can(admin, "admin:access")).toBe(true);
    expect(can(admin, "user:manage")).toBe(true);
    expect(can(admin, "inventory:propose")).toBe(false);
    expect(can(admin, "super:manage")).toBe(false);
  });

  it("USER yalnızca okuma ve onaya gönderme iznine sahiptir", () => {
    expect(can(user, "inventory:read")).toBe(true);
    expect(can(user, "inventory:propose")).toBe(true);
    for (const permission of ALL.filter((p) => p !== "inventory:read" && p !== "inventory:propose")) {
      expect(can(user, permission)).toBe(false);
    }
  });

  it("oturumsuz kullanıcı yalnızca envanteri okuyabilir", () => {
    expect(can(null, "inventory:read")).toBe(true);
    expect(can(null, "inventory:propose")).toBe(false);
    expect(can(null, "admin:access")).toBe(false);
  });

  it("requirePermission ServiceError(FORBIDDEN) fırlatır", () => {
    expect(() => requirePermission(user, "item:manage")).toThrow(ServiceError);
    try {
      requirePermission(user, "item:manage");
    } catch (error) {
      expect((error as ServiceError).code).toBe("FORBIDDEN");
    }
    expect(() => requirePermission(admin, "item:manage")).not.toThrow();
  });

  it("yönetici kullanıcı sınırı: SUPER_ADMIN ADMIN/USER, ADMIN yalnızca USER", () => {
    expect(canManageUser(superAdmin, { id: 2, role: "ADMIN" })).toBe(true);
    expect(canManageUser(superAdmin, { id: 3, role: "USER" })).toBe(true);
    expect(canManageUser(superAdmin, { id: 1, role: "SUPER_ADMIN" })).toBe(false);
    expect(canManageUser(admin, { id: 3, role: "USER" })).toBe(true);
    expect(canManageUser(admin, { id: 2, role: "ADMIN" })).toBe(false);
    expect(canManageUser(admin, { id: 1, role: "SUPER_ADMIN" })).toBe(false);
    expect(canManageUser(user, { id: 3, role: "USER" })).toBe(false);
  });

  it("ApprovalPolicy USER için onay ister", () => {
    expect(ApprovalPolicy.requiresApproval(user, "item:manage")).toBe(true);
    expect(ApprovalPolicy.requiresApproval(user, "inventory:read")).toBe(false);
    expect(ApprovalPolicy.requiresApproval(admin, "item:manage")).toBe(false);
    expect(ApprovalPolicy.requiresApproval(superAdmin, "item:manage")).toBe(false);
  });
});
