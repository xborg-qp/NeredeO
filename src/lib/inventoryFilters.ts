// Sade: Envanter filtrelerini okunabilir çiplere ve kaldırılabilir bağlantılara çevirir.
// Teknik: URLSearchParams ile sabit sıralı sorgu üretir; boş değerler ve atlanan anahtar dışarıda bırakılır; etiketler mevcut domain eşlemelerinden gelir, bilinmeyen anahtar ham değeri düşer.
import { getLabel, INVENTORY_KIND_LABELS } from "./domain";

export type InventoryFilterValues = { q: string; area: string; kind: string; status: string };

export const STATUS_FILTER_LABELS: Record<string, string> = {
  arizali: "Arızalı / Sorunlu",
  stok_yok: "Stok yok",
  uyari: "Kayıp / Bakımda",
  aktif: "Aktif / Stokta",
};

const ORDER: (keyof InventoryFilterValues)[] = ["q", "kind", "area", "status"];

export function inventoryQuery(
  filters: InventoryFilterValues,
  omit?: keyof InventoryFilterValues
): string {
  const params = new URLSearchParams();
  for (const key of ORDER) {
    if (key === omit) continue;
    const value = filters[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

export function inventoryChips(
  filters: InventoryFilterValues
): { key: keyof InventoryFilterValues; label: string; href: string }[] {
  const chips: { key: keyof InventoryFilterValues; label: string; href: string }[] = [];
  for (const key of ORDER) {
    const value = filters[key];
    if (!value) continue;
    const label =
      key === "q"
        ? `Arama: ${value}`
        : key === "kind"
          ? getLabel(INVENTORY_KIND_LABELS, value)
          : key === "status"
            ? getLabel(STATUS_FILTER_LABELS, value)
            : value;
    chips.push({ key, label, href: inventoryQuery(filters, key) });
  }
  return chips;
}
