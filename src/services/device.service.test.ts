// Sade: Cihaz-sarf uyumluluk sorgusunu doğrular.
// Teknik: Etiket eşleşmesi + doğrudan bağlantı birleşir, tekrar eden sarf getirilmez, reçine yazıcıda yalnızca RESIN görünür.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import { ServiceError } from "./errors";
import {
  createDevice,
  createDeviceIssue,
  deleteDeviceIssue,
  getCompatibleConsumables,
  getDevice,
  listDevices,
  updateDeviceIssueStatus,
} from "./device.service";

let db: TestDb;
let fdmId: number;
let resinId: number;
let laserId: number;

beforeAll(async () => {
  db = createTestDb();
  db.seed("--demo");
  fdmId = (await db.client.device.findFirstOrThrow({ where: { name: "3D Yazıcı - FDM" } })).id;
  resinId = (await db.client.device.findFirstOrThrow({ where: { name: "3D Yazıcı - Reçine" } })).id;
  laserId = (await db.client.device.findFirstOrThrow({ where: { name: "Lazer Yazıcı" } })).id;
});

afterAll(async () => {
  await db?.close();
});

async function names(deviceId: number) {
  const rows = await getCompatibleConsumables(deviceId, db.client);
  return rows.map((row) => row.name).sort();
}

describe("hibrit uyumluluk sorgusu", () => {
  it("PLA+PETG destekli FDM yazıcıda PLA ve PETG görünür, ABS gizlenir", async () => {
    expect(await names(fdmId)).toEqual(["PETG Filament", "PLA Filament"]);
  });

  it("doğrudan bağlı Toner, etiket eşleşmesi olmadan lazer yazıcıda görünür", async () => {
    expect(await names(laserId)).toEqual(["Toner"]);
  });

  it("doğrudan bağlantı ile etiket eşleşmesi aynı sarfı iki kez getirmez", async () => {
    const pla = await db.client.consumable.findFirstOrThrow({ where: { name: "PLA Filament" } });
    await db.client.deviceConsumable.create({ data: { deviceId: fdmId, consumableId: pla.id } });

    expect(await names(fdmId)).toEqual(["PETG Filament", "PLA Filament"]);
  });

  it("reçine yazıcıda yalnızca RESIN etiketli sarflar görünür", async () => {
    await db.client.consumable.create({
      data: { name: "Reçine Şişesi", consumableType: "FILAMENT", unit: "ADET", materialTag: "RESIN", stockQty: 2 },
    });
    expect(await names(resinId)).toEqual(["Reçine Şişesi"]);
  });

  it("getDevice uyumlu sarfları ve arızaları birlikte döndürür", async () => {
    const device = await getDevice(fdmId, db.client);
    expect(device?.name).toBe("3D Yazıcı - FDM");
    expect(device?.compatibleConsumables.map((row) => row.name).sort()).toEqual(["PETG Filament", "PLA Filament"]);
    expect(device?.issues.map((row) => row.title)).toEqual(["Nozzle tıkanıklığı"]);
  });
});

describe("cihaz filtreleri", () => {
  it("PRINTER_3D filtresi FDM ve reçine yazıcıları birlikte getirir", async () => {
    const rows = await listDevices({ type: "PRINTER_3D" }, db.client);
    expect(rows.map((row) => row.deviceType).sort()).toEqual(["PRINTER_3D_FDM", "PRINTER_3D_RESIN"]);
  });

  it("arama cihaz adında ve markasında çalışır", async () => {
    expect((await listDevices({ search: "prusa" }, db.client)).map((row) => row.id)).toEqual([fdmId]);
    expect((await listDevices({ search: "lazer" }, db.client)).map((row) => row.id)).toEqual([laserId]);
  });
});

describe("cihaz doğrulama ve arıza takibi", () => {
  it("geçersiz deviceType reddedilir", async () => {
    await expect(
      createDevice({ name: "Bozuk", deviceType: "TOST_MAKINESİ", operationalStatus: "ACTIVE" }, db.client)
    ).rejects.toMatchObject({ code: "invalid" } as Partial<ServiceError>);
  });

  it("arıza oluşturulur, durumu güncellenir ve silinir", async () => {
    const issue = await createDeviceIssue(
      fdmId,
      { title: "Test arızası", description: "Test", status: "OPEN" },
      db.client
    );
    expect(issue.status).toBe("OPEN");

    const updated = await updateDeviceIssueStatus(issue.id, fdmId, "RESOLVED", db.client);
    expect(updated.status).toBe("RESOLVED");

    await deleteDeviceIssue(issue.id, fdmId, db.client);
    const device = await getDevice(fdmId, db.client);
    expect(device?.issues.some((row) => row.id === issue.id)).toBe(false);
  });

  it("başka cihaza ait arıza güncellenemez", async () => {
    const issue = await createDeviceIssue(laserId, { title: "Başka arıza", status: "OPEN" }, db.client);
    await expect(updateDeviceIssueStatus(issue.id, fdmId, "RESOLVED", db.client)).rejects.toMatchObject({
      code: "notfound",
    });
  });
});
