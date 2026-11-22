// Sade: Envanter listelerinin katkı sahibi alanlarını korur.
// Teknik: listInventory ve item/device/consumable detaylarında createdBy/approvedBy ad ve renkleri döner.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import { createConsumable, getConsumable, listConsumables } from "./consumable.service";
import { createDevice, getDevice, listDevices } from "./device.service";
import { createItem, getItem, listInventory, listItems } from "./item.service";

let db: TestDb;
let itemId: number;
let deviceId: number;
let consumableId: number;

beforeAll(async () => {
  db = createTestDb();
  const area = await db.client.area.create({ data: { name: "Katkı Alanı" } });
  const creator = await db.client.user.create({
    data: { role: "USER", displayName: "Veli Öneren", accessCode: "NRD-CONTRIB-1", avatarColor: "#111111" },
  });
  const approver = await db.client.user.create({
    data: { role: "ADMIN", displayName: "Ali Onaylayan", accessCode: "NRD-CONTRIB-2", avatarColor: "#222222" },
  });

  itemId = (await createItem(
    { name: "Katkı Eşyası", areaId: area.id, createdById: creator.id, approvedById: approver.id },
    db.client
  )).id;
  deviceId = (await createDevice(
    { name: "Katkı Cihazı", createdById: creator.id, approvedById: approver.id },
    db.client
  )).id;
  consumableId = (await createConsumable(
    { name: "Katkı Sarfı", consumableType: "GENERAL", createdById: creator.id, approvedById: approver.id },
    db.client
  )).id;
  await createItem({ name: "Sahipsiz Eşya", areaId: area.id }, db.client);
});

afterAll(async () => {
  await db?.close();
});

describe("envanter sorguları katkı sahiplerini seçer", () => {
  it("listInventory ekleyen ve onaylayan adlarını/her renklerini döndürür", async () => {
    const rows = await listInventory(db.client);
    const item = rows.find((row) => row.id === itemId && row.kind === "item");
    expect(item?.createdBy).toEqual({ displayName: "Veli Öneren", avatarColor: "#111111" });
    expect(item?.approvedBy).toEqual({ displayName: "Ali Onaylayan", avatarColor: "#222222" });
    const orphan = rows.find((row) => row.name === "Sahipsiz Eşya");
    expect(orphan?.createdBy).toBeNull();
    expect(orphan?.approvedBy).toBeNull();
  });

  it(" item listesi ve detayı createdBy/approvedBy ilişkilerini taşır", async () => {
    const loaded = await getItem(itemId, db.client);
    const listed = (await listItems(db.client)).find((row) => row.id === itemId);
    for (const row of [loaded, listed]) {
      expect(row?.createdBy?.displayName).toBe("Veli Öneren");
      expect(row?.approvedBy?.displayName).toBe("Ali Onaylayan");
    }
  });

  it("cihaz listesi ve detayı createdBy/approvedBy ilişkilerini taşır", async () => {
    const loaded = await getDevice(deviceId, db.client);
    const listed = (await listDevices({}, db.client)).find((row) => row.id === deviceId);
    for (const row of [loaded, listed]) {
      expect(row?.createdBy?.displayName).toBe("Veli Öneren");
      expect(row?.approvedBy?.displayName).toBe("Ali Onaylayan");
    }
  });

  it("sarf listesi ve detayı createdBy/approvedBy ilişkilerini taşır", async () => {
    const loaded = await getConsumable(consumableId, db.client);
    const listed = (await listConsumables(db.client)).find((row) => row.id === consumableId);
    for (const row of [loaded, listed]) {
      expect(row?.createdBy?.displayName).toBe("Veli Öneren");
      expect(row?.approvedBy?.displayName).toBe("Ali Onaylayan");
    }
  });
});
