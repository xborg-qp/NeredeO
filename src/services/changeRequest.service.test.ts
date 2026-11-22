// Sade: Onay kuyruğunun güvenliğini korur.
// Teknik: USER talebi canlı tabloya yazmaz; onay/red/iptal yetkileri, çift onay engeli ve sahipsiz görsel silme kuralları doğrulanır.
import { mkdtempSync, promises as fs } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import type { Actor } from "./authorization";
import * as changeRequest from "./change-request.service";
import * as consumableService from "./consumable.service";
import * as itemService from "./item.service";

let db: TestDb;
let uploadsDir: string;
let previousUploadsDir: string | undefined;
let areaId: number;
let admin: Actor;
let user: Actor;
let otherUser: Actor;
let userSequence = 0;

async function makeActor(role: "ADMIN" | "USER", displayName: string): Promise<Actor> {
  userSequence += 1;
  const row = await db.client.user.create({
    data: { role, displayName, accessCode: `NRD-TEST-${userSequence}-${Date.now()}` },
  });
  return { id: row.id, role, displayName };
}

async function stageImage(name: string): Promise<string> {
  await fs.writeFile(path.join(uploadsDir, name), Buffer.from("sahte-png"));
  return `/uploads/${name}`;
}

async function fileExists(imagePath: string): Promise<boolean> {
  try {
    await fs.access(path.join(uploadsDir, path.basename(imagePath)));
    return true;
  } catch {
    return false;
  }
}

async function requestFor(actor: Actor, input: Parameters<typeof changeRequest.createChangeRequest>[1]) {
  return changeRequest.createChangeRequest(actor, input, db.client);
}

beforeAll(() => {
  previousUploadsDir = process.env.NEREDEO_UPLOADS_DIR;
  uploadsDir = mkdtempSync(path.join(os.tmpdir(), "neredeo-request-service-"));
  process.env.NEREDEO_UPLOADS_DIR = uploadsDir;
  db = createTestDb();
});

afterAll(async () => {
  await db.close();
  if (previousUploadsDir === undefined) delete process.env.NEREDEO_UPLOADS_DIR;
  else process.env.NEREDEO_UPLOADS_DIR = previousUploadsDir;
  await fs.rm(uploadsDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.client.changeRequest.deleteMany();
  await db.client.deviceIssue.deleteMany();
  await db.client.deviceSupportedMaterial.deleteMany();
  await db.client.deviceConsumable.deleteMany();
  await db.client.device.deleteMany();
  await db.client.consumable.deleteMany();
  await db.client.item.deleteMany();
  await db.client.session.deleteMany();
  await db.client.user.deleteMany();
  await db.client.area.deleteMany();
  for (const name of await fs.readdir(uploadsDir)) await fs.rm(path.join(uploadsDir, name), { force: true });

  areaId = (await db.client.area.create({ data: { name: "Test Alanı" } })).id;
  admin = await makeActor("ADMIN", "Ali Yönetici");
  user = await makeActor("USER", "Veli Kullanıcı");
  otherUser = await makeActor("USER", "Başka Kullanıcı");
});

describe("onay kuyruğu motoru", () => {
  it("USER talebi canlı tabloya yazmaz, PENDING olarak saklar", async () => {
    const imagePath = await stageImage("staged.png");
    const request = await requestFor(user, {
      entity: "ITEM",
      operation: "CREATE",
      payload: { name: "Talep Eşyası", areaId },
      imagePath,
      note: "ilk talep",
    });

    expect(request.status).toBe("PENDING");
    expect(request.createdById).toBe(user.id);
    expect(request.imagePath).toBe(imagePath);
    expect(JSON.parse(request.payload)).toEqual({ name: "Talep Eşyası", areaId });
    expect(await db.client.item.count()).toBe(0);
    expect(await fileExists(imagePath)).toBe(true);
  });

  it("ADMIN onayı gerçek kaydı oluşturur ve createdBy/approvedBy yazar", async () => {
    const imagePath = await stageImage("approved.png");
    const request = await requestFor(user, {
      entity: "ITEM",
      operation: "CREATE",
      payload: { name: "Onaylı Eşya", areaId },
      imagePath,
    });

    const result = await changeRequest.approveChangeRequest(admin, request.id, db.client);
    const item = await db.client.item.findFirstOrThrow({ where: { name: "Onaylı Eşya" } });
    expect(result.entityId).toBe(item.id);
    expect(item.createdById).toBe(user.id);
    expect(item.approvedById).toBe(admin.id);
    expect(item.imagePath).toBe(imagePath);

    const stored = await db.client.changeRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(stored.status).toBe("APPROVED");
    expect(stored.approvedById).toBe(admin.id);
    expect(stored.approvedAt).not.toBeNull();
  });

  it("USER onaylayamaz/reddedemez; aynı talep iki kez onaylanamaz", async () => {
    const request = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "Yetki", areaId } });

    await expect(changeRequest.approveChangeRequest(user, request.id, db.client)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(changeRequest.rejectChangeRequest(user, request.id, "neden", db.client)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await changeRequest.approveChangeRequest(admin, request.id, db.client);
    await expect(changeRequest.approveChangeRequest(admin, request.id, db.client)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    expect(await db.client.item.count()).toBe(1);
  });

  it("red, sahipsiz görseli siler; canlı kayıt veya diğer PENDING talep kullanıyorsa silmez", async () => {
    const orphan = await stageImage("orphan.png");
    const shared = await stageImage("shared.png");
    await itemService.createItem({ name: "Canlı", areaId, imagePath: shared }, db.client);

    const first = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "A", areaId }, imagePath: orphan });
    await changeRequest.rejectChangeRequest(admin, first.id, "gerekçe", db.client);
    expect(await fileExists(orphan)).toBe(false);
    const rejected = await db.client.changeRequest.findUniqueOrThrow({ where: { id: first.id } });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.note).toBe("gerekçe");
    expect(rejected.approvedById).toBe(admin.id);

    const second = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "B", areaId }, imagePath: shared });
    const third = await requestFor(otherUser, { entity: "ITEM", operation: "CREATE", payload: { name: "C", areaId }, imagePath: shared });
    await changeRequest.rejectChangeRequest(admin, second.id, "paylaşımlı", db.client);
    expect(await fileExists(shared)).toBe(true);

    await db.client.item.deleteMany();
    const fourth = await requestFor(otherUser, { entity: "ITEM", operation: "CREATE", payload: { name: "D", areaId }, imagePath: shared });
    await changeRequest.rejectChangeRequest(admin, third.id, "hâlâ bekleyen var", db.client);
    expect(await fileExists(shared)).toBe(true);

    await changeRequest.cancelChangeRequest(admin, fourth.id, db.client);
    expect(await fileExists(shared)).toBe(false);
  });

  it("iptal yalnızca sahip veya admin tarafından, sadece PENDING iken yapılır", async () => {
    const imagePath = await stageImage("cancelled.png");
    const request = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "İptal", areaId }, imagePath });

    await expect(changeRequest.cancelChangeRequest(otherUser, request.id, db.client)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await changeRequest.cancelChangeRequest(user, request.id, db.client);
    expect(await fileExists(imagePath)).toBe(false);
    expect((await db.client.changeRequest.findUniqueOrThrow({ where: { id: request.id } })).status).toBe("CANCELLED");
    await expect(changeRequest.cancelChangeRequest(user, request.id, db.client)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    await expect(changeRequest.approveChangeRequest(admin, request.id, db.client)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
  });

  it("hedef arada silinirse STALE_TARGET döner, talep PENDING kalır", async () => {
    const item = await itemService.createItem({ name: "Stale", areaId }, db.client);
    const request = await requestFor(user, {
      entity: "ITEM",
      operation: "UPDATE",
      targetId: item.id,
      payload: { name: "Yeni ad" },
    });
    await db.client.item.delete({ where: { id: item.id } });

    await expect(changeRequest.approveChangeRequest(admin, request.id, db.client)).rejects.toMatchObject({
      code: "STALE_TARGET",
    });
    expect((await db.client.changeRequest.findUniqueOrThrow({ where: { id: request.id } })).status).toBe("PENDING");
  });

  it("STOCK_ADJUST onayı stoğu delta kadar günceller", async () => {
    const consumable = await consumableService.createConsumable({ name: "Sarf", stockQty: 2 }, db.client);
    const request = await requestFor(user, {
      entity: "CONSUMABLE",
      operation: "STOCK_ADJUST",
      targetId: consumable.id,
      payload: { delta: 3 },
    });

    await changeRequest.approveChangeRequest(admin, request.id, db.client);
    const updated = await db.client.consumable.findUniqueOrThrow({ where: { id: consumable.id } });
    expect(updated.stockQty).toBe(5);
    expect(updated.approvedById).toBe(admin.id);
  });

  it("UPDATE onayı eski görseli temizler, yeni görseli korur", async () => {
    const oldImage = await stageImage("old.png");
    const newImage = await stageImage("new.png");
    const item = await itemService.createItem({ name: "Eski", areaId, imagePath: oldImage }, db.client);
    const request = await requestFor(user, {
      entity: "ITEM",
      operation: "UPDATE",
      targetId: item.id,
      payload: { name: "Yeni" },
      imagePath: newImage,
    });

    await changeRequest.approveChangeRequest(admin, request.id, db.client);
    const updated = await db.client.item.findUniqueOrThrow({ where: { id: item.id } });
    expect(updated.name).toBe("Yeni");
    expect(updated.imagePath).toBe(newImage);
    expect(updated.approvedById).toBe(admin.id);
    expect(await fileExists(oldImage)).toBe(false);
    expect(await fileExists(newImage)).toBe(true);
  });

  it("DELETE onayı görseli yalnızca onay anında siler", async () => {
    const imagePath = await stageImage("deleted.png");
    const item = await itemService.createItem({ name: "Silinecek", areaId, imagePath }, db.client);
    const request = await requestFor(user, {
      entity: "ITEM",
      operation: "DELETE",
      targetId: item.id,
      payload: {},
    });

    expect(await fileExists(imagePath)).toBe(true);
    await changeRequest.approveChangeRequest(admin, request.id, db.client);
    expect(await db.client.item.findUnique({ where: { id: item.id } })).toBeNull();
    expect(await fileExists(imagePath)).toBe(false);
  });

  it("sorgular sahip, bekleyen kuyruk ve denetim geçmişini ayırır", async () => {
    const approvedRequest = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "Onaylı", areaId } });
    await changeRequest.approveChangeRequest(admin, approvedRequest.id, db.client);
    const rejectedRequest = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "Reddedilen", areaId } });
    await changeRequest.rejectChangeRequest(admin, rejectedRequest.id, "yok", db.client);
    const pendingRequest = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "Bekleyen", areaId } });

    expect((await changeRequest.listMyRequests(user.id, db.client)).map((row) => row.id)).toEqual(
      expect.arrayContaining([approvedRequest.id, rejectedRequest.id, pendingRequest.id])
    );
    expect(await changeRequest.listMyRequests(otherUser.id, db.client)).toEqual([]);
    expect((await changeRequest.listPendingRequests(db.client)).map((row) => row.id)).toEqual([pendingRequest.id]);

    const audit = await changeRequest.listAuditRequests({}, db.client);
    const approved = audit.find((row) => row.id === approvedRequest.id);
    const rejected = audit.find((row) => row.id === rejectedRequest.id);
    expect(approved?.createdBy.displayName).toBe(user.displayName);
    expect(approved?.approvedBy?.displayName).toBe(admin.displayName);
    expect(rejected?.approvedBy?.displayName).toBe(admin.displayName);
    expect(audit.some((row) => row.id === pendingRequest.id)).toBe(false);
  });

  it("yönetici doğrudan işlemlerde createdById ve approvedById yazar", async () => {
    const item = await itemService.createItem(
      { name: "Doğrudan", areaId, createdById: admin.id, approvedById: admin.id },
      db.client
    );
    expect(item.createdById).toBe(admin.id);
    expect(item.approvedById).toBe(admin.id);
  });

  it("Setting tablosuna dokunmaz", async () => {
    const before = await db.client.setting.findMany();
    const request = await requestFor(user, { entity: "ITEM", operation: "CREATE", payload: { name: "Ayar", areaId } });
    await changeRequest.approveChangeRequest(admin, request.id, db.client);
    expect(await db.client.setting.findMany()).toEqual(before);
  });
});
