// Sade: Ana envanter sayfasını çizer; kayıt sayısı rozeti, katlanır filtreler, çipler, tek satır kartlar ve iki boş durum gösterir.
// Teknik: listInventory + listAreas + listStatuses paralel okunur; presentationFor türe göre durum etiketi/renk üretir; q/area/kind/status searchParams Promise'inden filtrelenir; inventoryChips/inventoryQuery çip ve URL'leri üretir; form key'i filtrelerden türetilerek kontrolsüz alanların aynı rota geçişinde bayat kalmaması sağlanır; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls filtreli base ile çizilir; ham entries boşsa ilk kayıt, filtre boşsa temizleme durumu seçilir; görsel yolu uploadUrl() ile basePath'e uyarlanır; EmptyStateLottie/ContributorBadge/StatusBadge kartları süsler.
import Link from "next/link";
import ContributorBadge from "@/components/ContributorBadge";
import EmptyStateLottie from "@/components/EmptyStateLottie";
import PaginationControls from "@/components/PaginationControls";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import { listAreas, listStatuses } from "@/services/admin.service";
import { listInventory, type InventoryEntry } from "@/services/item.service";
import { INVENTORY_KIND_LABELS, getLabel } from "@/lib/domain";
import { inventoryChips, inventoryQuery, type InventoryFilterValues } from "@/lib/inventoryFilters";
import { getItemStatusPresentation, matchesItemStatusFilter } from "@/lib/itemStatus";
import { paginate, readPage } from "@/lib/pagination";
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
  searchParams: Promise<{ q?: string; area?: string; kind?: string; status?: string; page?: string | string[] }>;
}) {
  const { q = "", area = "", kind = "", status = "", page: rawPage } = await searchParams;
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

  const probe = paginate(unified, 1);
  const paged = paginate(unified, readPage(rawPage, probe.pageCount));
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

      <form key={`q=${q}&kind=${kind}&area=${area}&status=${status}`} className="rounded-lg border bg-white p-4">
        <input name="q" defaultValue={q} placeholder="Ara (ad, tür, marka, model...)" className="w-full rounded border px-3 py-2" />
        <div className="mt-3 border-t pt-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <details>
              <summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele</summary>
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
                <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Uygula</button>
                <Link href="/" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
              </div>
            </details>

            {chips.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <Link key={chip.key} href={chip.href} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700">
                    {chip.label} ×
                  </Link>
                ))}
                <Link href={inventoryQuery(EMPTY_FILTERS)} className="text-sm text-gray-600 underline">Temizle</Link>
              </div>
            )}
          </div>
        </div>
      </form>

      {unified.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <div className="mx-auto flex flex-col items-center gap-4">
            <EmptyStateLottie />
            {entries.length === 0 ? (
              <>
                <h2 className="text-lg font-semibold">Henüz envanter kaydı yok.</h2>
                <p className="text-sm text-gray-600">İlk kaydı ekleyerek başlayın.</p>
                <Link href="/admin/items/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">İlk kaydı ekle</Link>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Filtrelerle eşleşen kayıt yok.</h2>
                <p className="text-sm text-gray-600">Arama kelimesini veya seçimleri değiştirin.</p>
                <Link href={inventoryQuery(EMPTY_FILTERS)} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtreleri temizle</Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {paged.items.map((u) => {
            const kindLabel = getLabel(INVENTORY_KIND_LABELS, u.kind, u.kind);
            return (
              <div key={`${u.kind}-${u.id}`} className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4">
                  <Link href={u.href} className="w-full sm:w-[170px] sm:shrink-0">
                    {u.imagePath ? (
                      <img src={uploadUrl(u.imagePath) ?? ""} alt={u.name} className="h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]" />
                    ) : (
                      <div className="flex h-40 w-full items-center justify-center rounded bg-gray-100 text-center text-sm text-gray-400 sm:h-[170px] sm:w-[170px]">Fotoğraf eklenmedi</div>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="min-w-0 space-y-2 break-words">
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        {u.area ? `${kindLabel} · ${u.area}` : kindLabel}
                      </p>
                      <h2 className="text-xl font-bold">
                        <Link href={u.href} className="hover:underline">{u.name}</Link>
                      </h2>
                      <p className="text-sm text-gray-700">{u.subtitle}</p>
                    </div>
                    <ContributorBadge name={u.createdBy?.displayName} avatarColor={u.createdBy?.avatarColor} label="Ekleyen" className="self-start" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
                  <StatusBadge text={u.statusLabel} tone={u.statusTone} />
                  <Link href={u.href} className="text-sm font-medium text-blue-600 hover:underline">Detay →</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <PaginationControls base={inventoryQuery({ q, kind, area, status })} result={paged} />
    </div>
  );
}
