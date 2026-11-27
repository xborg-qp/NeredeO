// Sade: Cihazları rozetli başlık, katlanır filtre, çipler ve tek satır kartlarla listeler; çalışma durumu ve açık arızayı rozetler.
// Teknik: readListFilters searchParams'ı okur; listDevices({type, search}) çağrısı korunur ve listAreas paralel okunur; geçersiz tür ALL'e düşer, alan filtresi sayfa içinde uygulanır; form key'i filtrelerden türetilir; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls filtreli base ile çizilir; aktif filtre yokken boşsa ilk kayıt, filtre varken boşsa temizleme durumu gösterilir; görsel uploadUrl() ile basePath'e uyarlanır ve tüm kart bağlantıları /devices/[id] adresine gider.
import Link from "next/link";
import ContributorBadge from "@/components/ContributorBadge";
import EmptyStateLottie from "@/components/EmptyStateLottie";
import PaginationControls from "@/components/PaginationControls";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DEVICE_TYPE_FILTERS,
  DEVICE_TYPE_FILTER_LABELS,
  DEVICE_TYPE_LABELS_FULL,
  DEVICE_TYPE_LABELS_SHORT,
  PRINTER_OPERATIONAL_LABELS,
  getLabel,
} from "@/lib/domain";
import { listChips, listFormKey, listQuery, readListFilters } from "@/lib/listFilters";
import { paginate, readPage } from "@/lib/pagination";
import { uploadUrl } from "@/lib/paths";
import { listAreas } from "@/services/admin.service";
import { listDevices } from "@/services/device.service";

type FilterKey = keyof typeof DEVICE_TYPE_FILTERS;

const FILTERS = Object.keys(DEVICE_TYPE_FILTERS) as FilterKey[];

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; area?: string; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const filters = readListFilters(params);
  const activeFilter: FilterKey = FILTERS.includes(filters.type as FilterKey) ? (filters.type as FilterKey) : "ALL";
  const [devices, areas] = await Promise.all([
    listDevices({ type: activeFilter, search: filters.q }),
    listAreas(),
  ]);

  const rows = devices.filter((device) => !filters.area || device.area?.name === filters.area);
  const noActiveFilters = !filters.q && activeFilter === "ALL" && !filters.area;
  const probe = paginate(rows, 1);
  const paged = paginate(rows, readPage(params.page, probe.pageCount));
  const chips = listChips("/devices", filters);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Envanter</Link>
          <h1 className="text-2xl font-bold">Cihazlar</h1>
          <p className="text-gray-600">Bilgisayar, akıllı tahta, konsol ve yazıcılar tek listede.</p>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
          {`${rows.length} kayıt`}
        </span>
      </div>

      <form key={listFormKey(filters)} className="rounded-lg border bg-white p-4">
        <input name="q" defaultValue={filters.q} placeholder="Ara (ad, marka, model...)" className="w-full rounded border px-3 py-2" />
        <div className="mt-3 border-t pt-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <details>
              <summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele</summary>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <select name="type" defaultValue={filters.type} className="rounded border px-3 py-2">
                  <option value="">Tümü</option>
                  {FILTERS.filter((key) => key !== "ALL").map((key) => (
                    <option key={key} value={key}>{getLabel(DEVICE_TYPE_FILTER_LABELS, key)}</option>
                  ))}
                </select>
                <select name="area" defaultValue={filters.area} className="rounded border px-3 py-2">
                  <option value="">Tüm Alanlar</option>
                  {areas.map((a) => (<option key={a.id} value={a.name}>{a.name}</option>))}
                </select>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Uygula</button>
                <Link href={listQuery("/devices", { q: "", type: "", area: "" })} className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
              </div>
            </details>

            {chips.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <Link key={chip.key} href={chip.href} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700">
                    {chip.label} ×
                  </Link>
                ))}
                <Link href={listQuery("/devices", { q: "", type: "", area: "" })} className="text-sm text-gray-600 underline">Temizle</Link>
              </div>
            )}
          </div>
        </div>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <div className="mx-auto flex flex-col items-center gap-4">
            <EmptyStateLottie />
            {noActiveFilters ? (
              <>
                <h2 className="text-lg font-semibold">Henüz cihaz yok.</h2>
                <p className="text-sm text-gray-600">İlk kaydı ekleyerek başlayın.</p>
                <Link href="/admin/devices/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">İlk kaydı ekle</Link>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Filtrelerle eşleşen cihaz yok.</h2>
                <p className="text-sm text-gray-600">Arama kelimesini veya seçimleri değiştirin.</p>
                <Link href={listQuery("/devices", { q: "", type: "", area: "" })} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtreleri temizle</Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {paged.items.map((device) => {
            const href = `/devices/${device.id}`;
            const active = device.operationalStatus === "ACTIVE";
            const hasIssue = device._count.issues > 0;
            const fullTypeLabel = getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType);
            const typeLabel = getLabel(DEVICE_TYPE_LABELS_SHORT, device.deviceType, fullTypeLabel);
            return (
              <div key={device.id} className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4">
                  <Link href={href} className="w-full sm:w-[170px] sm:shrink-0">
                    {device.imagePath ? (
                      <img src={uploadUrl(device.imagePath) ?? ""} alt={device.name} className="h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]" />
                    ) : (
                      <div className="flex h-40 w-full items-center justify-center rounded bg-gray-100 text-center text-sm text-gray-400 sm:h-[170px] sm:w-[170px]">Fotoğraf eklenmedi</div>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="min-w-0 space-y-2 break-words">
                      <p className="text-xs uppercase tracking-wide text-gray-500">{typeLabel}{device.area ? ` · ${device.area.name}` : ""}</p>
                      <h2 className="text-xl font-bold">
                        <Link href={href} className="hover:underline">{device.name}</Link>
                      </h2>
                      <p className="text-sm text-gray-700">
                        {[device.brand, device.model].filter(Boolean).join(" ") || fullTypeLabel}
                      </p>
                    </div>
                    <ContributorBadge name={device.createdBy?.displayName} avatarColor={device.createdBy?.avatarColor} label="Ekleyen" className="self-start" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge text={getLabel(PRINTER_OPERATIONAL_LABELS, device.operationalStatus, device.operationalStatus)} tone={active ? "green" : "gray"} />
                    {hasIssue && <StatusBadge text={`Açık arıza: ${device._count.issues}`} tone="red" />}
                  </div>
                  <Link href={href} className="text-sm font-medium text-blue-600 hover:underline">Detay →</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <PaginationControls base={listQuery("/devices", filters)} result={paged} />
    </div>
  );
}
