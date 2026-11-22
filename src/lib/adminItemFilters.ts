// Sade: Admin eşya listesinin filtrelerini okur, çiplerini/bağlantılarını üretir ve kayıtları süz er.
// Teknik: URLSearchParams ile q, area, status, createdBy, error sırası korunur; arama tr-TR case-fold, durum tone üzerinden, createdBy null güvenlidir.
import type { ItemWithArea } from "@/services/item.service";
import { getLabel } from "./domain";
import { STATUS_FILTER_LABELS } from "./inventoryFilters";
import { getItemStatusPresentation, matchesItemStatusFilter } from "./itemStatus";

export type AdminItemFilterValues = {
  q: string;
  area: string;
  status: string;
  createdBy: string;
  error: string;
};

type FilterKey = keyof AdminItemFilterValues;

const FILTER_ORDER: FilterKey[] = ["q", "area", "status", "createdBy"];
const ORDER: FilterKey[] = [...FILTER_ORDER, "error"];

export function readAdminItemFilters(params: {
  q?: string;
  area?: string;
  status?: string;
  createdBy?: string;
  error?: string;
}): AdminItemFilterValues {
  return {
    q: params.q ?? "",
    area: params.area ?? "",
    status: params.status ?? "",
    createdBy: params.createdBy ?? "",
    error: params.error ?? "",
  };
}

export function adminItemFormKey(filters: AdminItemFilterValues): string {
  return FILTER_ORDER.map((key) => `${key}=${filters[key]}`).join("&");
}

export function adminItemQuery(filters: AdminItemFilterValues, omit?: FilterKey): string {
  const params = new URLSearchParams();
  for (const key of ORDER) {
    if (key === omit) continue;
    const value = filters[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/admin?${query}` : "/admin";
}

export function adminItemChips(
  filters: AdminItemFilterValues,
  areaName: (id: string) => string
): Array<{ key: FilterKey; label: string; href: string }> {
  const chips: Array<{ key: FilterKey; label: string; href: string }> = [];
  for (const key of FILTER_ORDER) {
    const value = filters[key];
    if (!value) continue;
    const label =
      key === "q"
        ? `Arama: ${value}`
        : key === "area"
          ? `Alan: ${areaName(value)}`
          : key === "status"
            ? `Durum: ${getLabel(STATUS_FILTER_LABELS, value, value)}`
            : `Ekleyen: ${value}`;
    chips.push({ key, label, href: adminItemQuery(filters, key) });
  }
  return chips;
}

export function filterAdminItems(
  items: ItemWithArea[],
  filters: AdminItemFilterValues,
  statusLabels: Record<string, string>
): ItemWithArea[] {
  const query = filters.q.toLocaleLowerCase("tr-TR");
  return items.filter((item) => {
    if (query && !item.name.toLocaleLowerCase("tr-TR").includes(query)) return false;
    if (filters.area && item.area.id !== Number(filters.area)) return false;
    if (filters.createdBy && item.createdBy?.displayName !== filters.createdBy) return false;
    const presentation = getItemStatusPresentation(
      item.status,
      item.quantityAvailable,
      item.quantityTotal,
      statusLabels
    );
    return matchesItemStatusFilter(filters.status, presentation, presentation.tone);
  });
}
