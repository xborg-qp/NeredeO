// Sade: Kişi bazlı katkı sorgularını doğrular.
// Teknik: requesterId/reviewerId/role kombinasyonlarıyla üç tablodan detay linkli kayıtlar getirilir; boş sonuç hata değildir.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import { listPersonContributions } from "./contribution.service";
import { createConsumable } from "./consumable.service";
import { createDevice } from "./device.service";
import { createItem } from "./item.service";

let db: TestDb;
let creatorId: number;
let approverId: number;
let otherId: number;
let itemId: number;

beforeAll(async () => {
  db = createTestDb();
  const area = await db.client.area.create({ data: { name: "Katkı İzleme Alanı" } });
  const creator = await db.client.user.create({ data: { role: "USER", displayName: "Veli", accessCode: "NRD-K1", avatarColor: "#111111" } });
  const approver = await db.client.user.create({ data: { role: "ADMIN", displayName: "Ali", accessCode: "NRD-K2", avatarColor: "#222222" } });
  const other = await db.client.user.create({ data: { role: "USER", displayName: "Başka", accessCode: "NRD-K3" } });
  creatorId = creator.id;
  approverId = approver.id;
  otherId = other.id;

  itemId = (await createItem(
    { name: "Veli Eşyası", areaId: area.id, createdById: creator.id, approvedById: approver.id },
    db.client
  )).id;
  await createDevice({ name: "Veli Cihazı", createdById: creator.id, approvedById: approver.id }, db.client);
  await createConsumable(
    { name: "Veli Sarfı", consumableType: "GENERAL", createdById: creator.id, approvedById: approver.id },
    db.client
  );
  await createItem(
    { name: "Ali Eşyası", areaId: area.id, createdById: approver.id, approvedById: creator.id },
    db.client
  );
});

afterAll(async () => {
  await db?.close();
});

describe("kişiye göre envanter katkıları", () => {
  it("requesterId ile üç tablodaki öneren kayıtları detay linkiyle döndürür", async () => {
    const rows = await listPersonContributions({ requesterId: creatorId }, db.client);
    expect(rows.map((row) => row.name).sort()).toEqual(["Veli Cihazı", "Veli Eşyası", "Veli Sarfı"]);
    expect(rows.map((row) => row.kind).sort()).toEqual(["CONSUMABLE", "DEVICE", "ITEM"]);
    const item = rows.find((row) => row.kind === "ITEM" && row.id === itemId);
    expect(item?.href).toBe(`/items/${itemId}`);
    expect(item?.createdBy).toMatchObject({ displayName: "Veli" });
    expect(item?.approvedBy).toMatchObject({ displayName: "Ali" });
  });

  it("reviewerId ile onaylayan/reddeden yöneticinin kayıtlarını döndürür", async () => {
    const rows = await listPersonContributions({ reviewerId: approverId }, db.client);
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.approvedBy?.displayName === "Ali")).toBe(true);
  });

  it("personId + role reviewer kişinin onayladığı kayıtları bulur", async () => {
    const rows = await listPersonContributions({ personId: creatorId, role: "reviewer" }, db.client);
    expect(rows.map((row) => row.name)).toEqual(["Ali Eşyası"]);
  });

  it("katkısı olmayan kişi ve tek bir tablo boş sonuç üretmez hata", async () => {
    expect(await listPersonContributions({ requesterId: otherId }, db.client)).toEqual([]);
    expect((await listPersonContributions({}, db.client)).length).toBeGreaterThanOrEqual(4);
  });
});
