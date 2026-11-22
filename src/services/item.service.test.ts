// Sade: Eşyanın görseli değiştiğinde eski dosyanın silindiğini doğrular.
// Teknik: createTestDb + seed gerçek SQLite açar; vi.mock("@/lib/upload") yalnızca deleteUploadFile'i spy ile değiştirir, diğer export'lar gerçek kalır; üç senaryo: yeni yol, aynı yol, removeImage.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../test/testDb";

const { deleteUploadFile } = vi.hoisted(() => ({
  deleteUploadFile: vi.fn(async () => {}),
}));

vi.mock("@/lib/upload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/upload")>();
  return { ...actual, deleteUploadFile };
});

import { updateItem } from "./item.service";

describe("updateItem görsel temizliği", () => {
  let db: TestDb;
  let areaId: number;

  beforeAll(() => {
    db = createTestDb();
    db.seed();
  });

  afterAll(async () => {
    await db.close();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function addItem(name: string, imagePath: string | null) {
    const area = await db.client.area.create({ data: { name: `Alan ${name}` } });
    areaId = area.id;
    return db.client.item.create({ data: { name, areaId: area.id, imagePath } });
  }

  it("yeni görsel yolu verilince eski dosyayı siler", async () => {
    const item = await addItem("Eski fotoğraflı eşya", "/uploads/eski.png");

    await updateItem(item.id, { imagePath: "/uploads/yeni.png" }, db.client);

    expect(deleteUploadFile).toHaveBeenCalledTimes(1);
    expect(deleteUploadFile).toHaveBeenCalledWith("/uploads/eski.png");
    expect((await db.client.item.findUniqueOrThrow({ where: { id: item.id } })).imagePath).toBe("/uploads/yeni.png");
  });

  it("aynı görsel yolu korununca silmez", async () => {
    const item = await addItem("Aynı fotoğraflı eşya", "/uploads/eski.png");

    await updateItem(item.id, { imagePath: "/uploads/eski.png" }, db.client);

    expect(deleteUploadFile).not.toHaveBeenCalled();
  });

  it("removeImage true ise eski dosyayı siler", async () => {
    const item = await addItem("Kaldırılacak fotoğraflı eşya", "/uploads/eski.png");

    await updateItem(item.id, { removeImage: true }, db.client);

    expect(deleteUploadFile).toHaveBeenCalledTimes(1);
    expect(deleteUploadFile).toHaveBeenCalledWith("/uploads/eski.png");
    expect((await db.client.item.findUniqueOrThrow({ where: { id: item.id } })).imagePath).toBeNull();
  });

  it("mevcut görsel yoksa silme çağrısı yapmaz", async () => {
    const item = await addItem("Fotoğrafsız eşya", null);

    await updateItem(item.id, { name: "Yeni ad" }, db.client);

    expect(deleteUploadFile).not.toHaveBeenCalled();
    expect((await db.client.item.findUniqueOrThrow({ where: { id: item.id } })).name).toBe("Yeni ad");
  });
});
