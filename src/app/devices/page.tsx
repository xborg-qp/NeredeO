// Sade: Cihazları tipe ve aramaya göre süzüp kartlarla gösterir; çalışma durumu ve açık arızayı rozetler.
// Teknik: DEVICE_TYPE_FILTERS anahtarları sekme olur; listDevices({type, search}) çağrılır; aktif filtre \"ALL\" değilse gizli type alanı arama formuna taşınır; getLabel kısa/uzun tip etiketlerini seçer; uploadUrl görseli basePath'e uyarlar.
import Link from "next/link";
import ContributorBadge from "@/components/ContributorBadge";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DEVICE_TYPE_FILTERS,
  DEVICE_TYPE_FILTER_LABELS,
  DEVICE_TYPE_LABELS_FULL,
  DEVICE_TYPE_LABELS_SHORT,
  PRINTER_OPERATIONAL_LABELS,
  getLabel,
} from "@/lib/domain";
import { uploadUrl } from "@/lib/paths";
import { listDevices } from "@/services/device.service";

type FilterKey = keyof typeof DEVICE_TYPE_FILTERS;

const FILTERS = Object.keys(DEVICE_TYPE_FILTERS) as FilterKey[];

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string }>;
}) {
  const { type = "ALL", q = "" } = await searchParams;
  const activeFilter: FilterKey = FILTERS.includes(type as FilterKey) ? (type as FilterKey) : "ALL";
  const devices = await listDevices({ type: activeFilter, search: q });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cihazlar</h1>
        <p className="text-gray-600">Bilgisayar, akıllı tahta, konsol ve yazıcılar tek listede.</p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Cihaz türü filtresi">
        {FILTERS.map((key) => (
          <Link
            key={key}
            href={key === "ALL" ? "/devices" : `/devices?type=${key}`}
            className={`rounded-full px-4 py-2 text-sm ${
              activeFilter === key ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {DEVICE_TYPE_FILTER_LABELS[key]}
          </Link>
        ))}
      </nav>
      {activeFilter === "PRINTER_3D" && (
        <p className="text-sm text-gray-600">3D Yazıcı sekmesi FDM ve Reçine yazıcılarını birlikte gösterir.</p>
      )}

      <form className="flex flex-wrap gap-3 rounded-lg border bg-white p-4">
        <input name="q" defaultValue={q} placeholder="Cihaz ara (ad, marka, model)" className="flex-1 rounded border px-3 py-2" />
        {activeFilter !== "ALL" && <input type="hidden" name="type" value={activeFilter} />}
        <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Ara</button>
        <Link href="/devices" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
      </form>

      <p className="text-sm text-gray-600">{devices.length} cihaz bulundu.</p>

      {devices.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-gray-600">Bu filtreye uygun cihaz bulunamadı.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((device) => {
            const active = device.operationalStatus === "ACTIVE";
            const hasIssue = device._count.issues > 0;
            return (
              <Link key={device.id} href={`/devices/${device.id}`} className="relative block overflow-hidden rounded-lg border bg-white shadow-sm hover:shadow">
                <div className="absolute right-2 top-2 z-10">
                  <ContributorBadge name={device.createdBy?.displayName} avatarColor={device.createdBy?.avatarColor} />
                </div>
                {device.imagePath ? (
                  <img src={uploadUrl(device.imagePath) ?? ""} alt={device.name} className="h-36 w-full object-cover" />
                ) : (
                  <div className="flex h-36 w-full items-center justify-center bg-gray-100 text-sm text-gray-400">Fotoğraf yok</div>
                )}
                <div className="space-y-2 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500">
                    {getLabel(DEVICE_TYPE_LABELS_SHORT, device.deviceType, getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType))}
                  </p>
                  <h2 className="font-semibold">{device.name}</h2>
                  <p className="text-sm text-gray-700">
                    {[device.brand, device.model].filter(Boolean).join(" ") || getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType)}
                  </p>
                  {device.area && <p className="text-sm text-gray-600">Alan: {device.area.name}</p>}
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge text={getLabel(PRINTER_OPERATIONAL_LABELS, device.operationalStatus, device.operationalStatus)} tone={active ? "green" : "gray"} />
                    {hasIssue && <StatusBadge text={`Açık arıza: ${device._count.issues}`} tone="red" />}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
