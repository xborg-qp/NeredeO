// Sade: Talep özetlerini ve hata mesajlarını okunur kılar.
// Teknik: Varlık/işlem/kayıt adı, stok ve arıza talepleri, bozuk payload ve hata kodlarının Türkçe karşılığı test edilir.
import { describe, expect, it } from "vitest";
import {
  decisionMessage,
  entityLabel,
  operationLabel,
  requestSummary,
  statusPresentation,
} from "./requestSummary";

const request = (overrides: Record<string, unknown> = {}) => ({
  entityType: "ITEM",
  operation: "CREATE",
  status: "PENDING",
  targetId: null,
  payload: JSON.stringify({ name: "Robot Seti" }),
  note: null,
  ...overrides,
});

describe("talep özeti yardımcıları", () => {
  it.each([
    ["ITEM", "Eşya"],
    ["DEVICE", "Cihaz"],
    ["CONSUMABLE", "Sarf"],
    ["DEVICE_ISSUE", "Arıza"],
  ])("%s varlığını Türkçe adlandırır", (entity, expected) => {
    expect(entityLabel(entity)).toBe(expected);
  });

  it.each([
    ["CREATE", "Ekleme"],
    ["UPDATE", "Düzenleme"],
    ["DELETE", "Silme"],
    ["STOCK_ADJUST", "Stok Güncelleme"],
    ["ISSUE_REPORT", "Arıza Bildirimi"],
  ])("%s işlemini Türkçe adlandırır", (operation, expected) => {
    expect(operationLabel(operation)).toBe(expected);
  });

  it.each([
    ["PENDING", "Bekliyor", "yellow"],
    ["APPROVED", "Onaylandı", "green"],
    ["REJECTED", "Reddedildi", "red"],
    ["CANCELLED", "İptal", "gray"],
  ])("%s durumunu rozet metni ve tonuyla gösterir", (status, label, tone) => {
    expect(statusPresentation(status)).toEqual({ label, tone });
  });

  it("adı olan talebi varlık, işlem ve kayıt adıyla özetler", () => {
    expect(requestSummary(request())).toBe("Eşya / Ekleme: Robot Seti");
    expect(requestSummary(request({ entityType: "DEVICE", operation: "DELETE", payload: JSON.stringify({ name: "Yazıcı" }) })))
      .toBe("Cihaz / Silme: Yazıcı");
  });

  it("stok ve arıza taleplerini hedef ve miktar/başlıkla özetler", () => {
    expect(requestSummary(request({
      entityType: "CONSUMABLE",
      operation: "STOCK_ADJUST",
      targetId: 5,
      payload: JSON.stringify({ delta: -2 }),
    }))).toBe("Sarf / Stok Güncelleme: #5 (-2)");
    expect(requestSummary(request({
      entityType: "DEVICE_ISSUE",
      operation: "ISSUE_REPORT",
      targetId: 7,
      payload: JSON.stringify({ title: "Kağıt sıkışması" }),
    }))).toBe("Arıza / Arıza Bildirimi: Kağıt sıkışması");
  });

  it("bozuk veya eksik payload için güvenli özet üretir", () => {
    expect(requestSummary(request({ payload: "bozuk json" }))).toBe("Eşya / Ekleme: #?");
    expect(requestSummary(request({ payload: "{}", targetId: 3 }))).toBe("Eşya / Ekleme: #3");
  });

  it.each([
    ["pending", "Talebiniz onaya gönderildi."],
    ["cancelled", "Talebiniz iptal edildi."],
    ["approved", "Talep onaylandı ve envantere uygulandı."],
    ["rejected", "Talep reddedildi."],
    ["stock", "Stok güncellendi."],
  ])("%s sorgusu için açık Türkçe bildirim gösterir", (key, expected) => {
    expect(decisionMessage(key)).toBe(expected);
  });

  it("hata kodlarını anlaşılır Türkçe mesaja çevirir", () => {
    expect(decisionMessage("STALE_TARGET")).toBe("Hedef kayıt artık mevcut değil; talep yeniden gönderilmelidir.");
    expect(decisionMessage("INVALID_STATE")).toBe("Talep artık işlem göremez; durumu değişmiş olabilir.");
    expect(decisionMessage("FORBIDDEN")).toBe("Bu işlem için yetkiniz yok.");
    expect(decisionMessage("diger")).toBe("Bir hata oluştu. Lütfen tekrar deneyin.");
    expect(decisionMessage(undefined)).toBeNull();
  });
});
