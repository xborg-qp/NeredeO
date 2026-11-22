// Sade: Eşya envanterini ayrı sayfada listeler; alana ve ada göre süzüp durum/adet gösterir.
// Teknik: listItems/listAreas/listStatuses paralel okunur; getItemStatusPresentation durum etiketini üretir; q Türkçe küçük harfle aranır; görsel uploadUrl() ile basePath'e uyarlanır; her kart /items/[id] detayına gider.
import Link from "next/link";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { uploadUrl } from "@/lib/paths";
import { listAreas, listStatuses } from "@/services/admin.service";
import { listItems } from "@/services/item.service";

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; area?: string }>;
}) {
  const { q = "", area = "" } = await searchParams;
  const [items, areas, statuses] = await Promise.all([listItems(), listAreas(), listStatuses()]);
  const labels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const ql = q.trim().toLocaleLowerCase("tr-TR");

  const rows = items.filter((item) => {
    if (area && item.area.name !== area) return false;
    if (!ql) return true;
    return `${item.name} ${item.category ?? ""} ${item.area.name}`.toLocaleLowerCase("tr-TR").includes(ql);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Eşyalar</h1>
        <p className="text-gray-600">Atölyelerdeki genel eşya ve aletlerin envanteri.</p>
      </div>

      <form className="grid gap-3 rounded-lg border bg-white p-4 md:grid-cols-3">
        <input name="q" defaultValue={q} placeholder="Eşya ara" className="rounded border px-3 py-2" />
        <select name="area" defaultValue={area} className="rounded border px-3 py-2">
          <option value="">Tüm Alanlar</option>
          {areas.map((a) => (<option key={a.id} value={a.name}>{a.name}</option>))}
        </select>
        <div className="flex gap-2">
          <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Filtrele</button>
          <Link href="/items" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
        </div>
      </form>

      <p className="text-sm text-gray-600">{rows.length} eşya bulundu.</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((item) => {
          const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, labels);
          return (
            <Link key={item.id} href={`/items/${item.id}`} className="block overflow-hidden rounded-lg border bg-white shadow-sm hover:shadow">
              {item.imagePath ? (
                <img src={uploadUrl(item.imagePath) ?? ""} alt={item.name} className="h-36 w-full object-cover" />
              ) : (
                <div className="flex h-36 w-full items-center justify-center bg-gray-100 text-sm text-gray-400">Fotoğraf yok</div>
              )}
              <div className="space-y-1 p-4">
                <h2 className="font-semibold">{item.name}</h2>
                <p className="text-sm text-gray-600">{item.area.name}</p>
                <p className="text-sm text-gray-700">{presentation.label} · {item.quantityAvailable}/{item.quantityTotal} adet</p>
              </div>
            </Link>
          );
        })}
      </div>
      {rows.length === 0 && <p className="rounded-lg border bg-white p-8 text-center text-gray-600">Eşya bulunamadı.</p>}
    </div>
  );
}
