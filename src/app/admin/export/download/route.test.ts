// Sade: Excel indirme rotasının süper admin kapısını ve XLSX indirme sözleşmesini doğrular.
// Teknik: Yetki ve workbook üretimi taklit edilir; rota doğrudan Request ile çağrılır.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getActor: vi.fn(async () => ({ id: 4, role: "SUPER_ADMIN" })),
  can: vi.fn(() => true),
  buildInventoryXlsx: vi.fn(async () => Buffer.from("PK\x03\x04test")),
  isExportKind: vi.fn((value: string | null | undefined) =>
    ["all", "items", "devices", "consumables"].includes(value ?? "")
  ),
}));

vi.mock("@/services/authorization", () => ({ getActor: mocks.getActor, can: mocks.can }));
vi.mock("@/services/export.service", () => ({
  getActor: undefined,
  can: undefined,
  buildInventoryXlsx: mocks.buildInventoryXlsx,
  isExportKind: mocks.isExportKind,
}));

import { GET } from "./route";

function request(kind: string): Request {
  return new Request(`http://localhost/admin/export/download?kind=${kind}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getActor.mockResolvedValue({ id: 4, role: "SUPER_ADMIN" } as never);
  mocks.can.mockReturnValue(true);
  mocks.buildInventoryXlsx.mockResolvedValue(Buffer.from("PK\x03\x04test") as never);
  mocks.isExportKind.mockImplementation((value) => ["all", "items", "devices", "consumables"].includes(value ?? ""));
});

describe("GET /admin/export/download", () => {
  it("ADMIN kullanıcısını yönlendirir ve workbook üretmez", async () => {
    mocks.getActor.mockResolvedValue({ id: 1, role: "ADMIN" } as never);
    mocks.can.mockReturnValue(false);

    const response = await GET(request("all"));

    expect(response.status).toBe(307);
    expect(mocks.buildInventoryXlsx).not.toHaveBeenCalled();
  });

  it("geçersiz kapsamda 400 döner", async () => {
    const response = await GET(request("bad"));

    expect(response.status).toBe(400);
    expect(mocks.buildInventoryXlsx).not.toHaveBeenCalled();
  });

  it("süper admin için XLSX indirmesi döndürür", async () => {
    const response = await GET(request("items"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 2).toString()).toBe("PK");
    expect(mocks.buildInventoryXlsx).toHaveBeenCalledTimes(1);
    expect(mocks.buildInventoryXlsx).toHaveBeenCalledWith("items");
  });
});
