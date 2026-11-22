// Sade: Öğrencinin yönetim alanına girmesini engeller; buton yazısını da rolüne göre seçer.
// Teknik: isProposalActor yalnızca USER için true; submitLabel öğrenciye "Onaya Gönder", diğerlerine "Kaydet/Güncelle" verir; assertAdminAccess yetki yoksa /requests yönlendirmesi fırlatır.
import { redirect } from "next/navigation";
import { can, type Actor } from "@/services/authorization";

/** USER yalnızca "Onaya Gönder" formlarını kullanır; yönetim alanı kapalıdır. */
export function isProposalActor(actor: Actor | null): boolean {
  return actor?.role === "USER";
}

export function submitLabel(actor: Actor | null, editing: boolean): string {
  if (isProposalActor(actor)) return "Onaya Gönder";
  return editing ? "Güncelle" : "Kaydet";
}

/** Yönetim sayfalarının sunucu tarafı kapısı; USER'ı taleplerine döndürür. */
export function assertAdminAccess(actor: Actor | null): void {
  if (!can(actor, "admin:access")) redirect("/requests");
}
