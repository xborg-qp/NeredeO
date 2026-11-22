// Sade: Eşyanın durumunu (çalışıyor, arızalı, stok yok) etiket ve renge çevirir; filtreleri de o renge göre uygular.
// Teknik: saf fonksiyonlar; PROBLEMATIC_STATUSES arızalı/kayıp/bakımda; stok bitince "Stok yok" veya "Durum (Stok yok)" üretir; tone kırmızı/sarı/yeşil/mavi; matchesItemStatusFilter arıza/stok_yok/uyari/aktif filtrelerini karşılar.
export type StatusTone = "red" | "yellow" | "gray" | "green" | "blue";

export type ItemStatusPresentation = {
  label: string;
  tone: StatusTone;
  outOfStock: boolean;
};

const PROBLEMATIC_STATUSES = new Set(["arizali", "kayip", "bakimda"]);

export function getItemStatusPresentation(
  statusKey: string,
  quantityAvailable: number,
  quantityTotal: number,
  statusLabels: Record<string, string>
): ItemStatusPresentation {
  const outOfStock = quantityTotal <= 0 || quantityAvailable <= 0;
  const baseLabel = statusLabels[statusKey] || statusKey || "Durum belirtilmemiş";

  let tone: StatusTone = "blue";
  if (statusKey === "arizali") tone = "red";
  else if (statusKey === "kayip" || statusKey === "bakimda") tone = "yellow";
  else if (statusKey === "calisiyor") tone = "green";

  if (outOfStock && !PROBLEMATIC_STATUSES.has(statusKey)) {
    return { label: "Stok yok", tone: "gray", outOfStock: true };
  }

  if (outOfStock) {
    return { label: `${baseLabel} (Stok yok)`, tone, outOfStock: true };
  }

  return { label: baseLabel, tone, outOfStock: false };
}

export function matchesItemStatusFilter(
  filter: string,
  presentation: ItemStatusPresentation,
  tone: StatusTone
): boolean {
  if (!filter) return true;
  if (filter === "arizali") return tone === "red";
  if (filter === "stok_yok") return presentation.outOfStock;
  if (filter === "uyari") return tone === "yellow";
  if (filter === "aktif") return tone === "green" || tone === "blue";
  return true;
}
