// Sade: Ana envanter sayfasını çizer; başlıkta kayıt sayısı, katlanır filtreler, çipler ve tek kart listesi gösterir.
// Teknik: listInventory + listAreas + listStatuses paralel okunur; presentationFor türe göre durum etiketi/renk üretir; q/area/kind/status searchParams Promise'inden filtrelenir; inventoryChips/inventoryQuery çip ve URL'leri üretir; görsel yolu uploadUrl() ile basePath'e uyarlanır; ContributorBadge ve StatusBadge kartları süsler.
import Link from "next/link";
import ContributorBadge from "@/components/ContributorBadge";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import { listAreas, listStatuses } from "@/services/admin.service";
import { listInventory, type InventoryEntry } from "@/services/item.service";
import { INVENTORY_KIND_LABELS, getLabel } from "@/lib/domain";
import { inventoryChips, inventoryQuery, type InventoryFilterValues } from "@/lib/inventoryFilters";
import { getItemStatusPresentation, matchesItemStatusFilter } from "@/lib/itemStatus";
import { uploadUrl } from "@/lib/paths";

const EMPTY_FILTERS: InventoryFilterValues = { q: "", kind: "", area: "", status: "" };

type Unified = InventoryEntry & {
  area: string | null;
  statusLabel: string;
  statusTone: StatusTone;
  color?: string | null;
};

function presentationFor(
  entry: InventoryEntry,
  statusLabels: Record<string, string>
): { label: string; tone: StatusTone; outOfStock: boolean } {
  if (entry.kind === "item") {
    return getItemStatusPresentation(entry.status ?? "", entry.quantityAvailable ?? 0, entry.quantityTotal ?? 1, statusLabels);
  }
  if (entry.kind === "consumable") {
    const out = (entry.stockQty ?? 0) <= 0;
    return { label: out ? "Stok yok" : `Stok: ${entry.stockQty}`, tone: out ? "gray" : "blue", outOfStock: out };
  }
  const active = entry.status === "ACTIVE";
  return {
    label: active ? "Aktif / Kullanımda" : "Pasif / Kullanılmıyor",
    tone: active ? "green" : "gray",
    outOfStock: false,
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; area?: string; kind?: string; status?: string }>;
}) {
  const { q = "", area = "", kind = "", status = "" } = await searchParams;
  const [entries, areas, statuses] = await Promise.all([listInventory(), listAreas(), listStatuses()]);
  const statusLabels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const ql = q.trim().toLocaleLowerCase("tr-TR");

  let unified: Unified[] = entries.map((entry) => {
    const presentation = presentationFor(entry, statusLabels);
    return {
      ...entry,
      area: entry.areaName,
      statusLabel: presentation.label,
      statusTone: presentation.tone,
    };
  });

  unified = unified.filter((u) => {
    if (kind && u.kind !== kind) return false;
    if (area && u.area !== area && !u.subtitle.includes(area)) return false;
    if (status) {
      if (u.kind === "item") {
        const presentation = presentationFor(u, statusLabels);
        if (!matchesItemStatusFilter(status, presentation, presentation.tone)) return false;
      } else if (status === "arizali" && u.statusTone !== "red") return false;
      else if (status === "stok_yok" && !u.statusLabel.includes("Stok yok")) return false;
      else if (status === "uyari" && u.statusTone !== "yellow") return false;
      else if (status === "aktif" && u.statusTone !== "green" && u.statusTone !== "blue") return false;
    }
    if (ql) {
      const hay = `${u.name} ${u.subtitle} ${u.statusLabel}`.toLocaleLowerCase("tr-TR");
      if (!hay.includes(ql)) return false;
    }
    return true;
  });

  const chips = inventoryChips({ q, kind, area, status });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Envanter</h1>
          <p className="text-gray-600">Eşyalar, cihazlar ve sarf malzemeleri.</p>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
          {`${unified.length} kayıt`}
        </span>
      </div>

      <form className="rounded-lg border bg-white p-4">
        <input name="q" defaultValue={q} placeholder="Ara (ad, tür, marka, model...)" className="w-full rounded border px-3 py-2" />
        <details className="mt-3 border-t pt-3">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">Filtreler ▾</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <select name="kind" defaultValue={kind} className="rounded border px-3 py-2">
              <option value="">Tüm Türler</option>
              <option value="item">Eşyalar</option>
              <option value="device">Cihazlar</option>
              <option value="consumable">Sarf Malzemeler</option>
            </select>
            <select name="area" defaultValue={area} className="rounded border px-3 py-2">
              <option value="">Tüm Alanlar</option>
              {areas.map((a) => (<option key={a.id} value={a.name}>{a.name}</option>))}
            </select>
            <select name="status" defaultValue={status} className="rounded border px-3 py-2">
              <option value="">Tüm Durumlar</option>
              <option value="arizali">Arızalı / Sorunlu</option>
              <option value="stok_yok">Stok yok</option>
              <option value="uyari">Kayıp / Bakımda</option>
              <option value="aktif">Aktif / Stokta</option>
            </select>
          </div>
          <div className="mt-3 flex gap-2">
            <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtrele</button>
            <Link href="/" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
          </div>
        </details>
      </form>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <Link key={chip.key} href={chip.href} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700">
              {chip.label} ×
            </Link>
          ))}
          <Link href={inventoryQuery(EMPTY_FILTERS)} className="text-sm text-gray-600 underline">Temizle</Link>
        </div>
      )}

      {unified.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-gray-600">Kayıt bulunamadı.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {unified.map((u) => (
            <Link key={`${u.kind}-${u.id}`} href={u.href} className="block h-full">
              <div className="relative h-full overflow-hidden rounded-lg border bg-white shadow-sm hover:shadow">
                <div className="absolute right-2 top-2 z-10">
                  <ContributorBadge name={u.createdBy?.displayName} avatarColor={u.createdBy?.avatarColor} />
                </div>
                {u.imagePath ? (
                  <img src={uploadUrl(u.imagePath) ?? ""} alt={u.name} className="h-36 w-full object-cover" />
                ) : (
                  <div className="flex h-36 w-full items-center justify-center bg-gray-100 text-sm text-gray-400">Fotoğraf yok</div>
                )}
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500">{getLabel(INVENTORY_KIND_LABELS, u.kind, u.kind)}</p>
                      <h2 className="font-semibold">{u.name}</h2>
                    </div>
                    <StatusBadge text={u.statusLabel} tone={u.statusTone} />
                  </div>
                  <p className="text-sm text-gray-700">{u.subtitle}</p>
                  {u.area && <p className="text-sm text-gray-600">Alan: {u.area}</p>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
