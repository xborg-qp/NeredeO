// Sade: Tek eşyanın detayını ana envanterle uyumlu yol, görsel ve bilgi düzeniyle gösterir; stok paneli ortada açılır; açıklama hafif gri kutuda başlığıyla yer alır, açıklama yoksa kutu çizilmez.
// Teknik: params/searchParams Promise'inden id ve mesaj anahtarları okunur; getItem+listStatuses+getActor paralel; decisionMessage success/error mesajını çevirir; durum rozeti getItemStatusPresentation'dan gelir; submitLabel öğrenciye "Onaya Gönder", öğretmene "Güncelle" verir; adjustStockAction "ITEM" ile bağlanır; görsel uploadUrl ile basePath'e uyarlanır; açıklama bloğu rounded-lg border border-gray-200 bg-gray-50 p-3 kutusunda.
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adjustStockAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import { StatusBadge } from "@/components/StatusBadge";
import StockUpdatePanel from "@/components/StockUpdatePanel";
import { submitLabel } from "@/lib/adminAccess";
import { getItemStatusPresentation } from "@/lib/itemStatus";
import { uploadUrl } from "@/lib/paths";
import { decisionMessage } from "@/lib/requestSummary";
import { listStatuses } from "@/services/admin.service";
import { getActor } from "@/services/authorization";
import { getItem } from "@/services/item.service";

type Search = { success?: string; error?: string; stock?: string };

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-24 shrink-0 text-gray-500">{label}</span>
      <span>{children}</span>
    </div>
  );
}

export default async function ItemDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params;
  const { success, error, stock } = await searchParams;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) notFound();

  const [item, statuses, actor] = await Promise.all([getItem(itemId), listStatuses(), getActor()]);
  if (!item) notFound();
  const message = decisionMessage(success) ?? decisionMessage(error) ?? (stock ? decisionMessage("stock") : null);

  const statusLabels = Object.fromEntries(statuses.map((s) => [s.key, s.label]));
  const presentation = getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, statusLabels);

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-blue-700 hover:underline">← Envanter</Link>
      <div className="text-xs text-gray-500">
        <Link href="/" className="text-blue-700 hover:underline">Envanter</Link>
        <span className="mx-1.5 text-gray-400">›</span>
        <Link href="/items" className="text-blue-700 hover:underline">Eşyalar</Link>
        <span className="mx-1.5 text-gray-400">›</span>
        <span>{item.name}</span>
      </div>
      {message && <p className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{message}</p>}
      <div className="grid gap-6 rounded-lg border bg-white p-6 md:grid-cols-2">
        <div>
          {item.imagePath ? (
            <img
              src={uploadUrl(item.imagePath) ?? ""}
              alt={`${item.name} eşya fotoğrafı`}
              className="w-full rounded object-contain"
              loading="lazy"
            />
          ) : (
            <div className="flex h-64 w-full items-center justify-center rounded bg-gray-100 text-gray-400">Fotoğraf yok</div>
          )}
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{item.name}</h1>
            <StatusBadge text={presentation.label} tone={presentation.tone} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ContributorBadge name={item.createdBy?.displayName} avatarColor={item.createdBy?.avatarColor} label="Ekleyen" />
            {item.approvedBy && (
              <ContributorBadge name={item.approvedBy.displayName} avatarColor={item.approvedBy.avatarColor} label="Onaylayan" />
            )}
          </div>
          <InfoRow label="Alan">{item.area.name}</InfoRow>
          <InfoRow label="Adet">{`${item.quantityAvailable} / ${item.quantityTotal}`}</InfoRow>
          {item.category && <InfoRow label="Kategori">{item.category}</InfoRow>}
          {item.locationNote && <InfoRow label="Konum detayı">{item.locationNote}</InfoRow>}
          {item.description && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
              <p className="font-medium">Açıklama</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{item.description}</p>
            </div>
          )}
          <p className="text-xs text-gray-500">Son güncelleme: {item.updatedAt.toLocaleString("tr-TR")}</p>
          <StockUpdatePanel
            action={adjustStockAction.bind(null, "ITEM", item.id)}
            quantityAvailable={item.quantityAvailable}
            quantityTotal={item.quantityTotal}
            submitLabel={submitLabel(actor, true)}
          />
        </div>
      </div>
    </div>
  );
}
