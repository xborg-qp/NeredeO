// Sade: Talep kayıtlarındaki kısa kodları Türkçe yazıya çevirir; bozuk veride bile güvenli bir özet üretir.
// Teknik: entity/operation/status haritaları, durum rengi (tone), requestSummary JSON payload'u try/catch ile okur, decisionMessage ?error= anahtarlarını mesaja çevirir; tamamen saf fonksiyonlar.
/** Talep kayıtlarını kullanıcıya Türkçe ve tutarlı biçimde sunan saf yardımcılar. */

export type RequestTone = "yellow" | "green" | "red" | "gray";

export type SummaryRequest = {
  entityType: string;
  operation: string;
  status: string;
  targetId: number | null;
  payload: string;
  note?: string | null;
};

const ENTITY_LABELS: Record<string, string> = {
  ITEM: "Eşya",
  DEVICE: "Cihaz",
  CONSUMABLE: "Sarf",
  DEVICE_ISSUE: "Arıza",
};

const OPERATION_LABELS: Record<string, string> = {
  CREATE: "Ekleme",
  UPDATE: "Düzenleme",
  DELETE: "Silme",
  STOCK_ADJUST: "Stok Güncelleme",
  ISSUE_REPORT: "Arıza Bildirimi",
};

const STATUS_PRESENTATIONS: Record<string, { label: string; tone: RequestTone }> = {
  PENDING: { label: "Bekliyor", tone: "yellow" },
  APPROVED: { label: "Onaylandı", tone: "green" },
  REJECTED: { label: "Reddedildi", tone: "red" },
  CANCELLED: { label: "İptal", tone: "gray" },
};

const DECISION_MESSAGES: Record<string, string> = {
  pending: "Talebiniz onaya gönderildi.",
  cancelled: "Talebiniz iptal edildi.",
  approved: "Talep onaylandı ve envantere uygulandı.",
  rejected: "Talep reddedildi.",
  stock: "Stok güncellendi.",
  STALE_TARGET: "Hedef kayıt artık mevcut değil; talep yeniden gönderilmelidir.",
  INVALID_STATE: "Talep artık işlem göremez; durumu değişmiş olabilir.",
  FORBIDDEN: "Bu işlem için yetkiniz yok.",
};

export function entityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity;
}

export function operationLabel(operation: string): string {
  return OPERATION_LABELS[operation] ?? operation;
}

export function statusPresentation(status: string): { label: string; tone: RequestTone } {
  return STATUS_PRESENTATIONS[status] ?? { label: status, tone: "gray" };
}

export function requestSummary(request: SummaryRequest): string {
  let payload: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(request.payload);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    // Bozuk payload yüze de olsa güvenli bir özet üret.
  }

  const prefix = `${entityLabel(request.entityType)} / ${operationLabel(request.operation)}`;
  const target = request.targetId ? `#${request.targetId}` : "#?";
  if (request.operation === "STOCK_ADJUST") {
    const delta = Number(payload.delta);
    const amount = Number.isFinite(delta) ? `${delta > 0 ? "+" : ""}${delta}` : "?";
    return `${prefix}: ${target} (${amount})`;
  }
  const title = payload.name ?? payload.title;
  const detail = typeof title === "string" && title.trim() ? title.trim() : target;
  return `${prefix}: ${detail}`;
}

export function decisionMessage(key: string | string[] | undefined): string | null {
  if (typeof key !== "string" || !key) return null;
  return DECISION_MESSAGES[key] ?? "Bir hata oluştu. Lütfen tekrar deneyin.";
}
