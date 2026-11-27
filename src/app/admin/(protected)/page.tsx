// Sade: Admin eşya yönetimini kart listesi olarak çizer; pano, filtreler ve iki boş durum gösterir.
// Teknik: listItems/listAreas/listStatuses/getAdminDashboard paralel okunur; readAdminItemFilters/filterAdminItems filtreler; adminItemChips/adminItemFormKey çip ve form anahtarını üretir; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls filtreli base ile çizilir; görsel yolu uploadUrl ile basePath'e uyarlanır; silme deleteItemAction.bind ile function action olarak bağlanır; React 19 sözleşmesi için filtre formunda action/method/target yoktur.
import Link from "next/link";
import { deleteItemAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import EmptyStateLottie from "@/components/EmptyStateLottie";
import PaginationControls from "@/components/PaginationControls";
import { StatusBadge } from "@/components/StatusBadge";
import { adminItemChips, adminItemFormKey, adminItemQuery, filterAdminItems, readAdminItemFilters } from "@/lib/adminItemFilters";
import { STATUS_FILTER_LABELS } from "@/lib/inventoryFilters";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { paginate, readPage } from "@/lib/pagination";
import { uploadUrl } from "@/lib/paths";
import { getAdminDashboard, listAreas, listStatuses } from "@/services/admin.service";
import { can, getActor } from "@/services/authorization";
import { listItems } from "@/services/item.service";

const errors: Record<string, string> = {
  notfound: "Kayıt bulunamadı.",
  inuse: "Kayıt ilişkili veriler nedeniyle silinemedi.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; q?: string; area?: string; status?: string; createdBy?: string; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const filters = readAdminItemFilters(params);
  const actor = await getActor();
  const [items, areas, statuses, dashboard] = await Promise.all([
    listItems(),
    listAreas(),
    listStatuses(),
    getAdminDashboard(),
  ]);
  const statusLabels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const rows = filterAdminItems(items, filters, statusLabels);
  const probe = paginate(rows, 1);
  const paged = paginate(rows, readPage(params.page, probe.pageCount));
  const chips = adminItemChips(filters, (id) => areas.find((a) => a.id === Number(id))?.name ?? id);
  const contributors = Array.from(
    new Set(items.map((row) => row.createdBy?.displayName).filter((name): name is string => Boolean(name)))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">Eşya Yönetimi</h1>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
              <span className="mr-1 inline-block h-2 w-2 rounded-full bg-green-600" />
              {`${rows.length} kayıt`}
            </span>
          </div>
          <p className="text-gray-600">Eşyaları ekleyin, düzenleyin veya silin.</p>
        </div>
        <div className="flex items-center gap-2">
          {can(actor, "super:manage") && (
            <Link href="/admin/export" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Excel&apos;e Aktar</Link>
          )}
          <Link href="/admin/items/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">+ Yeni Eşya</Link>
        </div>
      </div>

      {filters.error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{errors[filters.error] || "Bir hata oluştu."}</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Eşya", value: dashboard.items },
          { label: "Cihaz", value: dashboard.devices },
          { label: "Sarf Malzeme", value: dashboard.consumables },
          { label: "Alan", value: dashboard.areas },
          { label: "Durum", value: dashboard.statuses },
          { label: "Açık Arıza", value: dashboard.openIssues },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg border bg-white p-3">
            <p className="text-xs text-gray-600">{stat.label}</p>
            <p className="text-xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      <form key={adminItemFormKey(filters)} className="rounded-lg border bg-white p-4">
        <input name="q" defaultValue={filters.q} placeholder="Ara (ad...)" className="w-full rounded border px-3 py-2" />
        <div className="mt-3 border-t pt-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <details>
              <summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele</summary>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <select name="area" defaultValue={filters.area} className="rounded border px-3 py-2">
                  <option value="">Tüm Alanlar</option>
                  {areas.map((area) => (<option key={area.id} value={area.id}>{area.name}</option>))}
                </select>
                <select name="status" defaultValue={filters.status} className="rounded border px-3 py-2">
                  <option value="">Tüm Durumlar</option>
                  {Object.entries(STATUS_FILTER_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <select name="createdBy" defaultValue={filters.createdBy} className="rounded border px-3 py-2">
                  <option value="">Tüm Ekleyenler</option>
                  {contributors.map((name) => (<option key={name} value={name}>{name}</option>))}
                </select>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Uygula</button>
                <Link href="/admin" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
              </div>
            </details>

            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <Link key={chip.key} href={chip.href} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700">
                    {chip.label} ×
                  </Link>
                ))}
                <Link href="/admin" className="text-sm text-gray-600 underline">Temizle</Link>
              </div>
            )}
          </div>
        </div>
      </form>

      {items.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <div className="mx-auto flex flex-col items-center gap-4">
            <EmptyStateLottie />
            <h2 className="text-lg font-semibold">Henüz eşya yok.</h2>
            <p className="text-sm text-gray-600">İlk kaydı ekleyerek başlayın.</p>
            <Link href="/admin/items/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">İlk kaydı ekle</Link>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <div className="mx-auto flex flex-col items-center gap-4">
            <EmptyStateLottie />
            <h2 className="text-lg font-semibold">Filtrelerle eşleşen eşya yok.</h2>
            <p className="text-sm text-gray-600">Arama kelimesini veya seçimleri değiştirin.</p>
            <Link href="/admin" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtreleri temizle</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {paged.items.map((item) => {
            const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, statusLabels);
            return (
              <div key={item.id} className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="flex gap-4 p-4">
                  {item.imagePath ? (
                    <img src={uploadUrl(item.imagePath) ?? ""} alt={item.name} className="h-[170px] w-[170px] shrink-0 rounded object-cover" />
                  ) : (
                    <div className="flex h-[170px] w-[170px] shrink-0 items-center justify-center rounded bg-gray-100 text-center text-sm text-gray-400">Fotoğraf eklenmedi</div>
                  )}
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <p className="text-xs uppercase tracking-wide text-gray-500">{item.area.name.toLocaleUpperCase("tr-TR")}</p>
                      <h2 className="text-xl font-bold">{item.name}</h2>
                      <p className="text-sm text-gray-600">{`${item.quantityAvailable}/${item.quantityTotal} adet`}</p>
                    </div>
                    <ContributorBadge name={item.createdBy?.displayName} avatarColor={item.createdBy?.avatarColor} label="Ekleyen" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
                  <StatusBadge text={presentation.label} tone={presentation.tone} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/items/${item.id}/edit`} className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">Düzenle</Link>
                    <Link href={`/items/${item.id}`} className="rounded border px-3 py-1 hover:bg-gray-50">Görüntüle</Link>
                    <form action={deleteItemAction.bind(null, item.id)}>
                      <button className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">Sil</button>
                    </form>
                    <Link href={`/items/${item.id}`} className="text-sm font-medium text-blue-600 hover:underline">Detay →</Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <PaginationControls base={adminItemQuery(filters)} result={paged} />
    </div>
  );
}
