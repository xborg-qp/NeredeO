// Sade: Action adaptörlerinin yetki ve yönlendirme sözleşmesini korur.
// Teknik: Prisma importu yasak; vi.mock ile servisler ve next/headers taklit edilir (çerez anahtarı var sayılır); REDIRECT fırlatılarak yönlendirme hedefleri doğrulanır.
import { readFileSync } from "fs";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const navigate = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
const getActor = vi.fn(
  async (): Promise<{ id: number; role: string; displayName: string } | null> => ({
    id: 1,
    role: "SUPER_ADMIN",
    displayName: "Ana Yönetici",
  })
);
const requirePermission = vi.fn((actor: { role: string } | null, permission: string) => {
  const allowed =
    actor !== null &&
    (permission === "inventory:read" ||
      (actor.role === "USER" && permission === "inventory:propose") ||
      actor.role === "ADMIN" ||
      actor.role === "SUPER_ADMIN");
  if (!allowed) throw new Error("FORBIDDEN");
});
const createDeviceIssue = vi.fn(async () => ({ id: 1, status: "OPEN" }));
const createDevice = vi.fn(async () => ({ id: 1 }));
const createItem = vi.fn(async () => ({ id: 1 }));
const getItem = vi.fn(async () => ({ id: 5, quantityAvailable: 2, quantityTotal: 5 }));
const updateItem = vi.fn(async () => ({ id: 5 }));
const updateConsumable = vi.fn(async () => ({ id: 6 }));
const createChangeRequest = vi.fn(async () => ({ id: 9 }));
const approveChangeRequest = vi.fn(async () => ({ entityId: 7 }));
const rejectChangeRequest = vi.fn(async () => {});
const cancelChangeRequest = vi.fn(async () => {});
const createSessionCookie = vi.fn(async () => "token");
const clearSessionCookie = vi.fn(async () => {});
const authenticateAccessCode = vi.fn(async () => ({ id: 2, role: "ADMIN", displayName: "Ali" }));
const authenticateSuperAdminPassword = vi.fn(async () => ({ id: 1, role: "SUPER_ADMIN", displayName: "Ana Yönetici" }));
const touchStudentUsage = vi.fn(async () => {});
const createUser = vi.fn(async () => ({ user: { id: 3 }, accessCode: "NRD-AAAA-BBBB" }));
const rotateAccessCode = vi.fn(async () => "NRD-CCCC-DDDD");
const updateUser = vi.fn(async () => ({ id: 3 }));
const deleteUser = vi.fn(async () => {});

vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => navigate(url) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ has: () => true })) }));
vi.mock("@/lib/auth", () => ({ createSessionCookie, clearSessionCookie }));
vi.mock("@/services/authorization", () => ({
  getActor,
  requirePermission,
  can: (actor: { role: string } | null, permission: string) => {
    if (permission === "inventory:read") return true;
    return actor?.role === "ADMIN" || actor?.role === "SUPER_ADMIN";
  },
  ApprovalPolicy: {
    requiresApproval: (actor: { role: string }, permission: string) =>
      actor.role === "USER" && permission !== "inventory:read",
  },
}));
vi.mock("@/services/user.service", () => ({
  authenticateAccessCode,
  authenticateSuperAdminPassword,
  createUser,
  rotateAccessCode,
  updateUser,
  deleteUser,
}));
vi.mock("@/services/student-profile.service", () => ({ touchStudentUsage }));
vi.mock("@/services/item.service", () => ({
  createItem,
  getItem,
  updateItem,
  deleteItem: vi.fn(async () => {}),
}));
vi.mock("@/services/consumable.service", () => ({
  getConsumable: vi.fn(async () => ({ id: 6, stockQty: 2 })),
  updateConsumable,
}));
vi.mock("@/services/change-request.service", () => ({
  createChangeRequest,
  approveChangeRequest,
  rejectChangeRequest,
  cancelChangeRequest,
  listMyRequests: vi.fn(async () => []),
  listPendingRequests: vi.fn(async () => []),
  listAuditRequests: vi.fn(async () => []),
}));
vi.mock("@/services/device.service", () => ({
  createDeviceIssue,
  createDevice,
  listDevices: vi.fn(async () => []),
  getDevice: vi.fn(async () => null),
  getCompatibleConsumables: vi.fn(async () => []),
  updateDevice: vi.fn(async () => ({ id: 1 })),
  deleteDevice: vi.fn(async () => {}),
  updateDeviceIssueStatus: vi.fn(async () => ({ id: 1 })),
  deleteDeviceIssue: vi.fn(async () => {}),
}));

const ACTION_FILES = ["auth", "item", "device", "consumable", "admin", "user", "request", "approval"].map(
  (name) => path.join(process.cwd(), "src/app/actions", `${name}.actions.ts`)
);

describe("action adaptörleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActor.mockResolvedValue({ id: 1, role: "SUPER_ADMIN", displayName: "Ana Yönetici" });
  });

  it("action dosyalarında doğrudan Prisma importu yoktur", () => {
    for (const file of ACTION_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/from\s+["']@prisma\/client["']/);
      expect(source).not.toMatch(/from\s+["']@\/lib\/prisma["']/);
    }
  });

  it("arıza action'ı /devices ve /devices/[id] yollarını yeniden doğrular", async () => {
    const { createDeviceIssueAction } = await import("./device.actions");
    const formData = new FormData();
    formData.set("title", "Yeni arıza");
    formData.set("description", "Açıklama");
    formData.set("status", "OPEN");

    await expect(createDeviceIssueAction(7, formData)).rejects.toThrow("REDIRECT:/admin/devices/7/edit");

    expect(createDeviceIssue).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ title: "Yeni arıza", description: "Açıklama", status: "OPEN" })
    );
    expect(revalidatePath).toHaveBeenCalledWith("/devices");
    expect(revalidatePath).toHaveBeenCalledWith("/devices/[id]", "page");
  });

  it("servis hata kodu redirect sorgusuna çevrilir", async () => {
    const { ServiceError } = await import("@/services/errors");
    createDevice.mockRejectedValueOnce(new ServiceError("invalid"));
    const { createDeviceAction } = await import("./device.actions");
    const formData = new FormData();
    formData.set("name", "Test");
    formData.set("deviceType", "BOZUK");

    await expect(createDeviceAction(formData)).rejects.toThrow("REDIRECT:/admin/devices/new?error=invalid");
  });

  it("erişim kodu ADMIN için /admin, USER için /requests yönlendirmesi yapar", async () => {
    const { accessCodeLoginAction } = await import("./auth.actions");
    getActor.mockResolvedValueOnce(null);
    const formData = new FormData();
    formData.set("accessCode", "nrd-aaaa-bbbb");

    await expect(accessCodeLoginAction(formData)).rejects.toThrow("REDIRECT:/admin");
    expect(authenticateAccessCode).toHaveBeenCalledWith("nrd-aaaa-bbbb");
    expect(createSessionCookie).toHaveBeenCalledWith(2);

    authenticateAccessCode.mockResolvedValueOnce({ id: 4, role: "USER", displayName: "Veli" });
    getActor.mockResolvedValueOnce(null);
    await expect(accessCodeLoginAction(formData)).rejects.toThrow("REDIRECT:/requests");
    expect(createSessionCookie).toHaveBeenCalledWith(4);
  });

  it("yanlış ana şifre login'e hata ile döner", async () => {
    const { ServiceError } = await import("@/services/errors");
    authenticateSuperAdminPassword.mockRejectedValueOnce(new ServiceError("PASSWORD_INVALID"));
    const { superAdminLoginAction } = await import("./auth.actions");
    getActor.mockResolvedValueOnce(null);
    const formData = new FormData();
    formData.set("password", "yanlis");

    await expect(superAdminLoginAction(formData)).rejects.toThrow("REDIRECT:/login?error=1");
  });

  it("ADMIN başka ADMIN oluşturamaz; hata kodu redirect'e çevrilir", async () => {
    const { ServiceError } = await import("@/services/errors");
    createUser.mockRejectedValueOnce(new ServiceError("FORBIDDEN"));
    const { createUserAction } = await import("./user.actions");
    const formData = new FormData();
    formData.set("displayName", "Başka Admin");
    formData.set("role", "ADMIN");

    await expect(createUserAction(formData)).rejects.toThrow("REDIRECT:/admin?error=FORBIDDEN");
  });

  it("kod yenileme yeni kodu döndürür", async () => {
    const { rotateAccessCodeAction } = await import("./user.actions");
    await expect(rotateAccessCodeAction(3)).rejects.toThrow("REDIRECT:/admin?ok=1&code=NRD-CCCC-DDDD");
    expect(rotateAccessCode).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 3);
  });

  it("USER envanter action'ı yerine PENDING talep oluşturur", async () => {
    const { createItemAction } = await import("./item.actions");
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });
    const formData = new FormData();
    formData.set("name", "Talep Eşyası");
    formData.set("areaId", "3");

    await expect(createItemAction(formData)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, role: "USER" }),
      expect.objectContaining({
        entity: "ITEM",
        operation: "CREATE",
        payload: expect.objectContaining({ name: "Talep Eşyası", areaId: 3 }),
      })
    );
    expect(createItem).not.toHaveBeenCalled();
  });

  it("ADMIN doğrudan işlemde createdById ve approvedById yazar", async () => {
    const { createItemAction } = await import("./item.actions");
    const formData = new FormData();
    formData.set("name", "Doğrudan Eşya");
    formData.set("areaId", "3");

    await expect(createItemAction(formData)).rejects.toThrow("REDIRECT:/admin");
    expect(createItem).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Doğrudan Eşya", createdById: 1, approvedById: 1 })
    );
    expect(createChangeRequest).not.toHaveBeenCalled();
  });

  it("hızlı stok ve arıza bildirimi talebe dönüşür", async () => {
    const { proposeStockAdjustAction, proposeIssueAction } = await import("./request.actions");
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });

    const stock = new FormData();
    stock.set("entity", "CONSUMABLE");
    stock.set("targetId", "5");
    stock.set("delta", "2");
    await expect(proposeStockAdjustAction(stock)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4 }),
      expect.objectContaining({
        entity: "CONSUMABLE",
        operation: "STOCK_ADJUST",
        targetId: 5,
        payload: { delta: 2 },
      })
    );

    const issue = new FormData();
    issue.set("title", "Arıza");
    await expect(proposeIssueAction(7, issue)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4 }),
      expect.objectContaining({ entity: "DEVICE_ISSUE", operation: "ISSUE_REPORT", targetId: 7 })
    );
  });

  it("iptal, onay ve red action'ları servise bağlanır", async () => {
    const { cancelRequestAction } = await import("./request.actions");
    const { approveRequestAction, rejectRequestAction } = await import("./approval.actions");
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });
    await expect(cancelRequestAction(9)).rejects.toThrow("REDIRECT:/requests?cancelled=1");
    expect(cancelChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }), 9);

    getActor.mockResolvedValue({ id: 1, role: "SUPER_ADMIN", displayName: "Ana Yönetici" });
    await expect(approveRequestAction(9)).rejects.toThrow("REDIRECT:/admin/requests?approved=1");
    expect(approveChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 9);

    const formData = new FormData();
    formData.set("note", "gerekçe");
    await expect(rejectRequestAction(9, formData)).rejects.toThrow("REDIRECT:/admin/requests?rejected=1");
    expect(rejectChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 9, "gerekçe");
  });

  it("hızlı stok güncellemesi USER için talep, yönetici için doğrudan işlemdir", async () => {
    const { adjustStockAction } = await import("./request.actions");
    const userForm = new FormData();
    userForm.set("delta", "2");
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });

    await expect(adjustStockAction("ITEM", 5, userForm)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, role: "USER" }),
      { entity: "ITEM", operation: "STOCK_ADJUST", targetId: 5, payload: { delta: 2 } }
    );
    expect(updateItem).not.toHaveBeenCalled();

    const adminForm = new FormData();
    adminForm.set("delta", "2");
    getActor.mockResolvedValue({ id: 1, role: "ADMIN", displayName: "Ali" });
    await expect(adjustStockAction("CONSUMABLE", 6, adminForm)).rejects.toThrow("REDIRECT:/consumables/6?stock=1");
    expect(updateConsumable).toHaveBeenCalledWith(6, { stockQty: 4, approvedById: 1 });
    expect(createChangeRequest).toHaveBeenCalledTimes(1);

    const itemForm = new FormData();
    itemForm.set("delta", "-1");
    await expect(adjustStockAction("ITEM", 5, itemForm)).rejects.toThrow("REDIRECT:/items/5?stock=1");
    expect(updateItem).toHaveBeenCalledWith(5, { quantityAvailable: 1, approvedById: 1 });
  });

  it("USER cihaz ve sarf envanter action'larını talep olarak gönderir", async () => {
    const { updateDeviceAction, createDeviceIssueAction } = await import("./device.actions");
    const { deleteConsumableAction } = await import("./consumable.actions");
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });
    const formData = new FormData();
    formData.set("name", "Cihaz");
    formData.set("title", "Arıza");

    await expect(updateDeviceAction(5, formData)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, role: "USER" }),
      expect.objectContaining({ entity: "DEVICE", operation: "UPDATE", targetId: 5 })
    );
    await expect(createDeviceIssueAction(5, formData)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, role: "USER" }),
      expect.objectContaining({ entity: "DEVICE_ISSUE", operation: "ISSUE_REPORT", targetId: 5 })
    );
    await expect(deleteConsumableAction(6)).rejects.toThrow("REDIRECT:/requests?pending=1");
    expect(createChangeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, role: "USER" }),
      expect.objectContaining({ entity: "CONSUMABLE", operation: "DELETE", targetId: 6 })
    );
  });

  it("USER yönetim ve onay action'larına erişemez", async () => {
    const { createUserAction, deleteUserAction } = await import("./user.actions");
    const { createAreaAction, deleteAreaAction, createStatusAction, deleteStatusAction, changePasswordAction } =
      await import("./admin.actions");
    const { approveRequestAction, rejectRequestAction } = await import("./approval.actions");
    const formData = new FormData();
    getActor.mockResolvedValue({ id: 4, role: "USER", displayName: "Veli" });

    await expect(createUserAction(formData)).rejects.toThrow("FORBIDDEN");
    await expect(deleteUserAction(3)).rejects.toThrow("FORBIDDEN");
    await expect(createAreaAction(formData)).rejects.toThrow("FORBIDDEN");
    await expect(deleteAreaAction(2)).rejects.toThrow("FORBIDDEN");
    await expect(createStatusAction(formData)).rejects.toThrow("FORBIDDEN");
    await expect(deleteStatusAction(2)).rejects.toThrow("FORBIDDEN");
    await expect(changePasswordAction(formData)).rejects.toThrow("FORBIDDEN");
    await expect(approveRequestAction(9)).rejects.toThrow("FORBIDDEN");
    await expect(rejectRequestAction(9, formData)).rejects.toThrow("FORBIDDEN");
  });
});
