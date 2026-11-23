// Sade: Cihazları yönetim listesinde gösterir; silme düğmesi sunar.
// Teknik: assertAdminAccess; listDevices; deleteDeviceAction; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls çizilir; küçük görsel uploadUrl ile; arıza sayısı ve durum rozeti.
import Link from "next/link";
import { deleteDeviceAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import PaginationControls from "@/components/PaginationControls";
import { DEVICE_TYPE_LABELS_FULL, PRINTER_OPERATIONAL_LABELS, getLabel } from "@/lib/domain";
import { paginate, readPage } from "@/lib/pagination";
import { uploadUrl } from "@/lib/paths";
import { listDevices } from "@/services/device.service";

export default async function AdminDevicesPage({ searchParams }: { searchParams: Promise<{ error?: string; page?: string | string[] }> }) {
  const { error, page: rawPage } = await searchParams;
  const devices = await listDevices();
  const probe = paginate(devices, 1);
  const paged = paginate(devices, readPage(rawPage, probe.pageCount));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Cihaz Yönetimi</h1>
          <p className="text-gray-600">Bilgisayar, yazıcı ve diğer cihazları yönetin.</p>
        </div>
        <Link href="/admin/devices/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">+ Yeni Cihaz</Link>
      </div>
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error === "upload" ? "Görsel yüklenemedi." : "Bir hata oluştu."}</p>}

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left"><tr><th className="p-3">Cihaz</th><th className="p-3">Tür</th><th className="p-3">Alan</th><th className="p-3">Durum</th><th className="p-3">Arıza</th><th className="p-3">Ekleyen</th><th className="p-3">İşlemler</th></tr></thead>
          <tbody>
            {paged.items.map((device) => {
              const del = deleteDeviceAction.bind(null, device.id);
              return (
                <tr key={device.id} className="border-t">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {device.imagePath && <img src={uploadUrl(device.imagePath) ?? ""} alt={device.name} className="h-12 w-12 rounded border object-cover" />}
                      <span className="font-medium">{device.name}</span>
                    </div>
                  </td>
                  <td className="p-3">{getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType, device.deviceType)}</td>
                  <td className="p-3">{device.area?.name || "-"}</td>
                  <td className="p-3">{getLabel(PRINTER_OPERATIONAL_LABELS, device.operationalStatus, device.operationalStatus)}</td>
                  <td className="p-3">{device._count.issues}</td>
                  <td className="p-3">
                    <ContributorBadge name={device.createdBy?.displayName} avatarColor={device.createdBy?.avatarColor} />
                  </td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/devices/${device.id}/edit`} className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">Düzenle</Link>
                      <Link href={`/devices/${device.id}`} className="rounded border px-3 py-1 hover:bg-gray-50">Görüntüle</Link>
                      <form action={del}><button className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">Sil</button></form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {paged.total === 0 && <tr><td className="p-4 text-gray-600" colSpan={7}>Henüz cihaz yok.</td></tr>}
          </tbody>
        </table>
      </div>
      <PaginationControls base="/admin/devices" result={paged} />
    </div>
  );
}
