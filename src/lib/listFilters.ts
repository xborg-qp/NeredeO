// Sade: Eşya ve cihaz listelerinin filtre değerlerini tek biçimde okur, çiplerini ve bağlantılarını üretir.
// Teknik: Sabit q/type/area sırası korunur; URLSearchParams boş değerleri ve atlanan anahtarı dışarıda bırakır, etiketler mevcut cihaz türü eşlemesinden gelir.
import { DEVICE_TYPE_FILTER_LABELS, getLabel } from "./domain";

export type ListFilterValues = { q: string; type: string; area: string };
export type ListFilterKey = keyof ListFilterValues;

const ORDER: ListFilterKey[] = ["q", "type", "area"];

export function readListFilters(params: { q?: string; type?: string; area?: string }): ListFilterValues {
  return {
    q: params.q ?? "",
    type: params.type ?? "",
    area: params.area ?? "",
  };
}

export function listFormKey(filters: ListFilterValues): string {
  return ORDER.map((key) => `${key}=${filters[key]}`).join("&");
}

export function listQuery(path: string, filters: ListFilterValues, omit?: ListFilterKey): string {
  const params = new URLSearchParams();
  for (const key of ORDER) {
    if (key === omit) continue;
    const value = filters[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function listChips(
  path: string,
  filters: ListFilterValues
): Array<{ key: ListFilterKey; label: string; href: string }> {
  const chips: Array<{ key: ListFilterKey; label: string; href: string }> = [];
  for (const key of ORDER) {
    const value = filters[key];
    if (!value) continue;
    const label =
      key === "q"
        ? `Arama: ${value}`
        : key === "type"
          ? `Tür: ${getLabel(DEVICE_TYPE_FILTER_LABELS, value, value)}`
          : `Alan: ${value}`;
    chips.push({ key, label, href: listQuery(path, filters, key) });
  }
  return chips;
}
