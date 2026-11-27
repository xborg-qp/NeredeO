// Sade: Eşya envanterini rozetli başlık, katlanır filtre, çipler ve tek satır kartlarla listeler.
// Teknik: readListFilters searchParams'ı okur; listItems/listAreas/listStatuses paralel okunur; alan adı ve Türkçe küçük harfli q name/category/area içinde aranır; form key'i filtrelerden türetilir; filtre sonucu paginate ile 50'şer sayfaya bölünür ve PaginationControls filtreli base ile çizilir; ham liste boşsa ilk kayıt, filtre boşsa temizleme durumu gösterilir; görsel uploadUrl() ile basePath'e uyarlanır ve tüm kart bağlantıları /items/[id] adresine gider.
import Link from "next/link";
import ContributorBadge from "@/components/ContributorBadge";
import EmptyStateLottie from "@/components/EmptyStateLottie";
import PaginationControls from "@/components/PaginationControls";
import { StatusBadge } from "@/components/StatusBadge";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { listChips, listFormKey, listQuery, readListFilters } from "@/lib/listFilters";
import { paginate, readPage } from "@/lib/pagination";
import { uploadUrl } from "@/lib/paths";
import { listAreas, listStatuses } from "@/services/admin.service";
import { listItems } from "@/services/item.service";

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; area?: string; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const filters = readListFilters(params);
  const [items, areas, statuses] = await Promise.all([listItems(), listAreas(), listStatuses()]);
  const labels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const ql = filters.q.trim().toLocaleLowerCase("tr-TR");

  const rows = items.filter((item) => {
    if (filters.area && item.area.name !== filters.area) return false;
    if (!ql) return true;
    return `${item.name} ${item.category ?? ""} ${item.area.name}`.toLocaleLowerCase("tr-TR").includes(ql);
  });

  const probe = paginate(rows, 1);
  const paged = paginate(rows, readPage(params.page, probe.pageCount));
  const chips = listChips("/items", filters);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Envanter</Link>
          <h1 className="text-2xl font-bold">Eşyalar</h1>
          <p className="text-gray-600">Atölyelerdeki genel eşya ve aletlerin envanteri.</p>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
          {`${rows.length} kayıt`}
        </span>
      </div>

      <form key={listFormKey(filters)} className="rounded-lg border bg-white p-4">
        <input name="q" defaultValue={filters.q} placeholder="Ara (ad, kategori, alan...)" className="w-full rounded border px-3 py-2" />
        <div className="mt-3 border-t pt-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <details>
              <summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele</summary>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <select name="area" defaultValue={filters.area} className="rounded border px-3 py-2">
                  <option value="">Tüm Alanlar</option>
                  {areas.map((a) => (<option key={a.id} value={a.name}>{a.name}</option>))}
                </select>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Uygula</button>
                <Link href={listQuery("/items", { q: "", type: "", area: "" })} className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
              </div>
            </details>

            {chips.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <Link key={chip.key} href={chip.href} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700">
                    {chip.label} ×
                  </Link>
                ))}
                <Link href={listQuery("/items", { q: "", type: "", area: "" })} className="text-sm text-gray-600 underline">Temizle</Link>
              </div>
            )}
          </div>
        </div>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <div className="mx-auto flex flex-col items-center gap-4">
            <EmptyStateLottie />
            {items.length === 0 ? (
              <>
                <h2 className="text-lg font-semibold">Henüz eşya yok.</h2>
                <p className="text-sm text-gray-600">İlk kaydı ekleyerek başlayın.</p>
                <Link href="/admin/items/new" className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">İlk kaydı ekle</Link>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Filtrelerle eşleşen eşya yok.</h2>
                <p className="text-sm text-gray-600">Arama kelimesini veya seçimleri değiştirin.</p>
                <Link href={listQuery("/items", { q: "", type: "", area: "" })} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtreleri temizle</Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {paged.items.map((item) => {
            const href = `/items/${item.id}`;
            const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, labels);
            return (
              <div key={item.id} className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4">
                  <Link href={href} className="w-full sm:w-[170px] sm:shrink-0">
                    {item.imagePath ? (
                      <img src={uploadUrl(item.imagePath) ?? ""} alt={item.name} className="h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]" />
                    ) : (
                      <div className="flex h-40 w-full items-center justify-center rounded bg-gray-100 text-center text-sm text-gray-400 sm:h-[170px] sm:w-[170px]">Fotoğraf eklenmedi</div>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="min-w-0 space-y-2 break-words">
                      <p className="text-xs uppercase tracking-wide text-gray-500">{item.area.name}</p>
                      <h2 className="text-xl font-bold">
                        <Link href={href} className="hover:underline">{item.name}</Link>
                      </h2>
                      <p className="text-sm text-gray-700">{presentation.label.toLocaleLowerCase("tr-TR")} · {item.quantityAvailable} / {item.quantityTotal}</p>
                    </div>
                    <ContributorBadge name={item.createdBy?.displayName} avatarColor={item.createdBy?.avatarColor} label="Ekleyen" className="self-start" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
                  <StatusBadge text={presentation.label} tone={presentation.tone} />
                  <Link href={href} className="text-sm font-medium text-blue-600 hover:underline">Detay →</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <PaginationControls base={listQuery("/items", filters)} result={paged} />
    </div>
  );
}
