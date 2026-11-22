// Sade: Sade: Yönetim panosunu özet sayılarla gösterir.
// Teknik: Teknik: getAdminDashboard ile eşya/cihaz/sarf/alan/durum/açık arıza sayıları; yeni ekleme bağlantıları; ?error sorgusu.
import Link from "next/link";
import { deleteItemAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { uploadUrl } from "@/lib/paths";
import { getAdminDashboard, listStatuses } from "@/services/admin.service";
import { listItems } from "@/services/item.service";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const errors: Record<string, string> = { notfound: "Kayıt bulunamadı.", inuse: "Kayıt ilişkili veriler nedeniyle silinemedi." };
  const [items, statuses, dashboard] = await Promise.all([listItems(), listStatuses(), getAdminDashboard()]);
  const statusLabels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Eşya Yönetimi</h1>
          <p className="text-gray-600">Eşyaları ekleyin, düzenleyin veya silin.</p>
        </div>
        <Link href="/admin/items/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">+ Yeni Eşya</Link>
      </div>

      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{errors[error] || "Bir hata oluştu."}</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Eşya", value: dashboard.items },
          { label: "Cihaz", value: dashboard.devices },
          { label: "Sarf Malzeme", value: dashboard.consumables },
          { label: "Alan", value: dashboard.areas },
          { label: "Durum", value: dashboard.statuses },
          { label: "Açık Arıza", value: dashboard.openIssues },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border bg-white p-3">
            <p className="text-xs text-gray-600">{item.label}</p>
            <p className="text-xl font-semibold">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr><th className="p-3">Eşya</th><th className="p-3">Alan</th><th className="p-3">Adet</th><th className="p-3">Durum</th><th className="p-3">Ekleyen</th><th className="p-3">İşlemler</th></tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, statusLabels);
              const del = deleteItemAction.bind(null, item.id);
              return (
                <tr key={item.id} className="border-t">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {item.imagePath && <img src={uploadUrl(item.imagePath) ?? ""} alt={item.name} className="h-12 w-12 rounded object-cover border" />}
                      <span className="font-medium">{item.name}</span>
                    </div>
                  </td>
                  <td className="p-3">{item.area.name}</td>
                  <td className="p-3">{item.quantityAvailable}/{item.quantityTotal}</td>
                  <td className="p-3">{presentation.label}</td>
                  <td className="p-3">
                    <ContributorBadge name={item.createdBy?.displayName} avatarColor={item.createdBy?.avatarColor} />
                  </td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/items/${item.id}/edit`} className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">Düzenle</Link>
                      <Link href={`/items/${item.id}`} className="rounded border px-3 py-1 hover:bg-gray-50">Görüntüle</Link>
                      <form action={del}><button className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">Sil</button></form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td className="p-4 text-gray-600" colSpan={6}>Henüz eşya yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
