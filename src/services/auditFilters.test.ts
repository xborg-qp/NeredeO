// Sade: Denetim ekranının filtrelerini doğrular.
// Teknik: Gerçek SQLite üzerinde onay/red/iptal varsayılanı, reviewerId/requesterId/status filtreleri ve adların taşınması kontrol edilir.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/testDb";
import type { Actor } from "./authorization";
import {
  approveChangeRequest,
  cancelChangeRequest,
  createChangeRequest,
  listAuditRequests,
  rejectChangeRequest,
  type ChangeRequestWithUsers,
} from "./change-request.service";

let db: TestDb;
let areaId: number;
let admin: Actor;
let otherAdmin: Actor;
let user: Actor;
let otherUser: Actor;
let approvedId: number;
let rejectedId: number;
let cancelledId: number;
let pendingId: number;

async function makeActor(role: "ADMIN" | "USER", displayName: string, code: string): Promise<Actor> {
  const row = await db.client.user.create({
    data: { role, displayName, accessCode: code },
  });
  return { id: row.id, role, displayName };
}

beforeAll(async () => {
  db = createTestDb();
  areaId = (await db.client.area.create({ data: { name: "Denetim Alanı" } })).id;
  admin = await makeActor("ADMIN", "Ali Onaycı", "NRD-A1");
  otherAdmin = await makeActor("ADMIN", "Ayşe Onaycı", "NRD-A2");
  user = await makeActor("USER", "Veli Öneren", "NRD-U1");
  otherUser = await makeActor("USER", "Zeynep Öneren", "NRD-U2");

  const payload = { name: "Denetim Eşyası", areaId };
  const makeRequest = (actor: Actor) =>
    createChangeRequest(actor, { entity: "ITEM", operation: "CREATE", payload }, db.client);

  approvedId = (await makeRequest(user)).id;
  await approveChangeRequest(admin, approvedId, db.client);

  rejectedId = (await makeRequest(user)).id;
  await rejectChangeRequest(admin, rejectedId, "gerekçe", db.client);

  cancelledId = (await makeRequest(otherUser)).id;
  await cancelChangeRequest(otherUser, cancelledId, db.client);

  pendingId = (await makeRequest(user)).id;
});

afterAll(async () => {
  await db?.close();
});

describe("denetim filtreleri", () => {
  it("varsayılan liste onay, red ve iptalleri içerir; bekleyen talebi dışlar", async () => {
    const rows = await listAuditRequests({}, db.client);
    expect(rows.map((row) => row.id).sort()).toEqual([approvedId, rejectedId, cancelledId].sort());
    expect(rows.some((row) => row.id === pendingId)).toBe(false);
  });

  it("reviewerId yalnızca o yöneticinin karar verdiği talepleri getirir", async () => {
    const rows = await listAuditRequests({ reviewerId: admin.id }, db.client);
    expect(rows.map((row) => row.id).sort()).toEqual([approvedId, rejectedId].sort());
    expect(await listAuditRequests({ reviewerId: otherAdmin.id }, db.client)).toEqual([]);
  });

  it("requesterId yalnızca o kişinin gönderdiği talepleri getirir", async () => {
    const rows = await listAuditRequests({ requesterId: user.id }, db.client);
    expect(rows.map((row) => row.id).sort()).toEqual([approvedId, rejectedId].sort());
    expect((await listAuditRequests({ requesterId: otherUser.id }, db.client)).map((row) => row.id)).toEqual([cancelledId]);
  });

  it("status CANCELLED filtresi iptal edilen talebi bulur ve adları taşır", async () => {
    const rows: ChangeRequestWithUsers[] = await listAuditRequests({ status: "CANCELLED" }, db.client);
    expect(rows.map((row) => row.id)).toEqual([cancelledId]);
    expect(rows[0].createdBy.displayName).toBe("Zeynep Öneren");
  });

  it("filtreler birlikte uygulanır", async () => {
    const rows = await listAuditRequests({ requesterId: user.id, reviewerId: admin.id, status: "REJECTED" }, db.client);
    expect(rows.map((row) => row.id)).toEqual([rejectedId]);
    expect(rows[0].approvedBy?.displayName).toBe("Ali Onaycı");
  });
});
