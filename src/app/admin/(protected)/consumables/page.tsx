// Sade: Sarfları yönetim listesinde gösterir; silme düğmesi sunar.
// Teknik: assertAdminAccess; listConsumables; deleteConsumableAction; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls çizilir; düzenleme/ekleme bağlantıları; ?error sorgusu.
import Link from "next/link";
import { deleteConsumableAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import PaginationControls from "@/components/PaginationControls";
import { CONSUMABLE_TYPE_LABELS_FULL, CONSUMABLE_UNIT_LABELS, MATERIAL_TAG_LABELS, getLabel } from "@/lib/domain";
import { paginate, readPage } from "@/lib/pagination";
import { listConsumables } from "@/services/consumable.service";

export default async function AdminConsumablesPage({ searchParams }: { searchParams: Promise<{ error?: string; page?: string | string[] }> }) {
  const { error, page: rawPage } = await searchParams;
  const items = await listConsumables();
  const probe = paginate(items, 1);
  const paged = paginate(items, readPage(rawPage, probe.pageCount));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Sarf Malzemeler</h1><p className="text-gray-600">Filament, toner ve genel sarf stoklarını yönetin.</p></div>
        <Link href="/admin/consumables/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">+ Yeni Sarf Malzeme</Link>
      </div>
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error === "upload" ? "Görsel yüklenemedi." : "Bir hata oluştu."}</p>}
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left"><tr><th className="p-3">Ad</th><th className="p-3">Tür</th><th className="p-3">Birim</th><th className="p-3">Etiket</th><th className="p-3">Renk</th><th className="p-3">Stok</th><th className="p-3">Ekleyen</th><th className="p-3">İşlemler</th></tr></thead>
          <tbody>
            {paged.items.map((c) => {
              const del = deleteConsumableAction.bind(null, c.id);
              return (
                <tr key={c.id} className="border-t">
                  <td className="p-3 font-medium">{c.name}</td>
                  <td className="p-3">{getLabel(CONSUMABLE_TYPE_LABELS_FULL, c.consumableType, c.consumableType)}</td>
                  <td className="p-3">{getLabel(CONSUMABLE_UNIT_LABELS, c.unit, c.unit)}</td>
                  <td className="p-3">{c.materialTag ? getLabel(MATERIAL_TAG_LABELS, c.materialTag, c.materialTag) : "-"}</td>
                  <td className="p-3">{c.color ? <span className="inline-block h-4 w-4 rounded border border-gray-300 align-middle" style={{ backgroundColor: c.color }} title={c.color} /> : "-"}</td>
                  <td className="p-3 font-medium">{c.stockQty}</td>
                  <td className="p-3">
                    <ContributorBadge name={c.createdBy?.displayName} avatarColor={c.createdBy?.avatarColor} />
                  </td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/consumables/${c.id}/edit`} className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">Düzenle</Link>
                      <Link href={`/consumables/${c.id}`} className="rounded border px-3 py-1 hover:bg-gray-50">Görüntüle</Link>
                      <form action={del}><button className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">Sil</button></form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {paged.total === 0 && <tr><td className="p-4 text-gray-600" colSpan={8}>Henüz kayıt yok.</td></tr>}
          </tbody>
        </table>
      </div>
      <PaginationControls base="/admin/consumables" result={paged} />
    </div>
  );
}
