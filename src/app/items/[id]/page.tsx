// Sade: Tek eşyanın detayını gösterir; hızlı stok güncelleme formunu role göre etiketler.
// Teknik: params/searchParams Promise'inden id ve mesaj anahtarları okunur; getItem+listStatuses+getActor paralel; decisionMessage success/error mesajını çevirir; submitLabel öğrenciye \"Onaya Gönder\", öğretmene \"Güncelle\" verir; adjustStockAction \"ITEM\" ile bağlanır; görsel uploadUrl ile basePath'e uyarlanır.
import Link from "next/link";
import { notFound } from "next/navigation";
import { adjustStockAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import { submitLabel } from "@/lib/adminAccess";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { uploadUrl } from "@/lib/paths";
import { decisionMessage } from "@/lib/requestSummary";
import { listStatuses } from "@/services/admin.service";
import { getActor } from "@/services/authorization";
import { getItem } from "@/services/item.service";

type Search = { success?: string; error?: string };

export default async function ItemDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params;
  const { success, error } = await searchParams;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) notFound();

  const [item, statuses, actor] = await Promise.all([getItem(itemId), listStatuses(), getActor()]);
  if (!item) notFound();
  const message = decisionMessage(success) ?? decisionMessage(error);

  const statusLabels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, statusLabels);

  return (
    <div className="space-y-4">
      <Link href="/items" className="text-sm text-blue-700 hover:underline">← Eşyalara dön</Link>
      {message && <p className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{message}</p>}
      <section className="rounded-lg border bg-white p-5">
        <h2 className="text-lg font-semibold">Hızlı Stok Güncelleme</h2>
        <p className="mt-1 text-sm text-gray-600">Mevcut adet: {item.quantityAvailable} / {item.quantityTotal}. Pozitif veya negatif fark girin.</p>
        <form action={adjustStockAction.bind(null, "ITEM", item.id)} className="mt-3 flex flex-wrap items-center gap-2">
          <input name="delta" type="number" required defaultValue={1} className="w-28 rounded border px-3 py-2" aria-label="Adet farkı" />
          <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white hover:bg-blue-800">{submitLabel(actor, true)}</button>
        </form>
      </section>
      <div className="grid gap-6 rounded-lg border bg-white p-6 md:grid-cols-2">
        <div>
          {item.imagePath ? (
            <img
              src={uploadUrl(item.imagePath) ?? ""}
              alt={`${item.name} eşya fotoğrafı`}
              className="w-full rounded object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-64 w-full items-center justify-center rounded bg-gray-100 text-gray-400">Fotoğraf yok</div>
          )}
        </div>
        <div className="space-y-3">
          <h1 className="text-2xl font-bold">{item.name}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <ContributorBadge name={item.createdBy?.displayName} avatarColor={item.createdBy?.avatarColor} label="Ekleyen" />
            {item.approvedBy && (
              <ContributorBadge name={item.approvedBy.displayName} avatarColor={item.approvedBy.avatarColor} label="Onaylayan" />
            )}
          </div>
          <p><span className="font-medium">Alan:</span> {item.area.name}</p>
          {item.locationNote && <p><span className="font-medium">Konum detayı:</span> {item.locationNote}</p>}
          {item.category && <p><span className="font-medium">Kategori:</span> {item.category}</p>}
          <p><span className="font-medium">Adet:</span> {item.quantityAvailable} / {item.quantityTotal}</p>
          <p><span className="font-medium">Durum:</span> {presentation.label}</p>
          {item.description && (
            <div>
              <p className="font-medium">Açıklama:</p>
              <p className="whitespace-pre-wrap text-gray-700">{item.description}</p>
            </div>
          )}
          <p className="text-xs text-gray-500">Son güncelleme: {item.updatedAt.toLocaleString("tr-TR")}</p>
        </div>
      </div>
    </div>
  );
}
