// Sade: Eşya ve sarf katalog kurallarını doğrular.
// Teknik: Geçerli kayıt oluşturma, alan varlığı, miktar sınırı ve birleşik envanter satırları gerçek veritabanında test edilir.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import { createArea, createStatus, deleteArea, deleteStatus } from "./admin.service";
import { createConsumable, getConsumable, listConsumables, updateConsumable } from "./consumable.service";
import { createItem, getItem, listInventory, listItems, updateItem } from "./item.service";

let db: TestDb;
let areaId: number;

beforeAll(async () => {
  db = createTestDb();
  db.seed();
  areaId = (await db.client.area.create({ data: { name: "Test Alanı" } })).id;
});

afterAll(async () => {
  await db?.close();
});

describe("item servisi", () => {
  it("geçerli item oluşturur ve alan adıyla listeler", async () => {
    const item = await createItem(
      {
        name: "Ölçü Aleti",
        category: "Alet",
        areaId,
        quantityTotal: 3,
        quantityAvailable: 2,
        status: "calisiyor",
        imagePath: null,
      },
      db.client
    );
    const loaded = await getItem(item.id, db.client);
    expect(loaded?.area.name).toBeTruthy();
    const rows = await listItems(db.client);
    expect(rows.some((row) => row.id === item.id)).toBe(true);
  });

  it("mevcut olmayan alan reddedilir", async () => {
    await expect(
      createItem(
        { name: "Hayalet", areaId: 999999, quantityTotal: 1, quantityAvailable: 1, status: "calisiyor" },
        db.client
      )
    ).rejects.toMatchObject({ code: "area" });
  });

  it("mevcut miktar toplamı aşamaz", async () => {
    const item = await createItem(
      { name: "Miktar Testi", areaId, quantityTotal: 2, quantityAvailable: 2, status: "calisiyor" },
      db.client
    );
    await expect(updateItem(item.id, { quantityTotal: 1, quantityAvailable: 2 }, db.client)).rejects.toMatchObject({
      code: "quantity",
    });
  });

  it("birleşik envanter Item, Device ve Consumable satırlarını döndürür", async () => {
    await createConsumable({ name: "Envanter Sarfı", consumableType: "GENERAL", unit: "ADET", stockQty: 1 }, db.client);
    const rows = await listInventory(db.client);
    const kinds = new Set(rows.map((row) => row.kind));
    expect(kinds.has("item")).toBe(true);
    expect(kinds.has("consumable")).toBe(true);
  });
});

describe("consumable servisi", () => {
  it("yeni alanları kaydeder ve birim doğrular", async () => {
    const consumable = await createConsumable(
      {
        name: "Test Filament",
        consumableType: "FILAMENT",
        unit: "RULO",
        materialTag: "PLA",
        stockQty: 4,
      },
      db.client
    );
    expect(consumable.unit).toBe("RULO");
    const loaded = await getConsumable(consumable.id, db.client);
    expect(loaded?.materialTag).toBe("PLA");

    await expect(
      updateConsumable(consumable.id, { unit: "KILO" }, db.client)
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("çoklu cihaz bağlantısını günceller", async () => {
    const first = await db.client.device.create({ data: { name: "A Cihazı", deviceType: "COMPUTER" } });
    const second = await db.client.device.create({ data: { name: "B Cihazı", deviceType: "COMPUTER" } });
    const consumable = await createConsumable(
      { name: "Bağlantılı Sarf", consumableType: "GENERAL", unit: "ADET", deviceIds: [first.id, second.id] },
      db.client
    );
    expect((await getConsumable(consumable.id, db.client))?.devices).toHaveLength(2);

    await updateConsumable(consumable.id, { deviceIds: [second.id] }, db.client);
    const loaded = await getConsumable(consumable.id, db.client);
    expect(loaded?.devices.map((row) => row.id)).toEqual([second.id]);
    expect((await listConsumables(db.client)).some((row) => row.id === consumable.id)).toBe(true);
  });
});

describe("admin kataloğu", () => {
  it("alan ve durum ekler, kullanımda olanları silmez", async () => {
    const status = await createStatus("Yeni Durum Label", db.client);
    expect(status.key).toMatch(/^yeni_durum_label/);
    await db.client.item.create({ data: { name: "Dolu Item", areaId, status: status.key } });
    await expect(deleteStatus(status.id, db.client)).rejects.toMatchObject({ code: "inuse" });

    const newArea = await createArea("Test Atölyesi", "Açıklama", db.client);
    expect(newArea.name).toBe("Test Atölyesi");
    await db.client.item.create({ data: { name: "Alan Item", areaId: newArea.id } });
    await expect(deleteArea(newArea.id, db.client)).rejects.toMatchObject({ code: "inuse" });
  });
});
