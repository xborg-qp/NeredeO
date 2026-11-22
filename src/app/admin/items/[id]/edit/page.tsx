// Sade: Sade: Mevcut eşyayı düzenleme formunda açar; görsel değiştirme ve kaldırma imkânı verir.
// Teknik: Teknik: getItem + listAreas + listStatuses okunur; ImageCropUpload mevcut görseli uploadUrl ile alır; isProposalActor proposeItemUpdateAction/updateItemAction seçer.
import Link from "next/link";
import { notFound } from "next/navigation";
import { proposeItemUpdateAction, updateItemAction } from "@/app/actions";
import ImageCropUpload from "@/components/ImageCropUpload";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { uploadUrl } from "@/lib/paths";
import { listAreas, listStatuses } from "@/services/admin.service";
import { getActor } from "@/services/authorization";
import { getItem } from "@/services/item.service";

const ERRORS: Record<string, string> = {
  invalid: "Lütfen gerekli alanları geçerli şekilde doldurun.",
  quantity: "Mevcut adet, toplam adetten büyük olamaz.",
  area: "Seçilen alan geçersiz.",
  upload: "Görsel yüklenemedi. Dosya türü/boyutu geçersiz (en fazla 5MB; jpg, png, webp, gif).",
};

export default async function EditItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) notFound();

  const [actor, item, areas, statuses] = await Promise.all([getActor(), getItem(itemId), listAreas(), listStatuses()]);
  if (!item) notFound();
  const proposal = isProposalActor(actor);
  const action = proposal ? proposeItemUpdateAction.bind(null, item.id) : updateItemAction.bind(null, item.id);
  const cancelHref = proposal ? "/requests" : "/admin";

  return (
    <div className="mx-auto max-w-2xl rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-2xl font-bold">{proposal ? "Eşya Önerisi — Onaya Gönder" : "Eşyayı Düzenle"}</h1>
      {error && <p className="mb-4 rounded bg-red-50 p-2 text-sm text-red-700">{ERRORS[error] || "Bir hata oluştu."}</p>}
      <form action={action} className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Ad *</label><input name="name" required defaultValue={item.name} className="w-full rounded border px-3 py-2" /></div>
        <div><label className="mb-1 block text-sm font-medium">Kategori</label><input name="category" defaultValue={item.category ?? ""} className="w-full rounded border px-3 py-2" /></div>
        <div><label className="mb-1 block text-sm font-medium">Alan *</label><select name="areaId" required defaultValue={item.areaId} className="w-full rounded border px-3 py-2">{areas.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}</select></div>
        <div><label className="mb-1 block text-sm font-medium">Toplam Adet</label><input name="quantityTotal" type="number" min="0" defaultValue={item.quantityTotal} className="w-full rounded border px-3 py-2" /></div>
        <div><label className="mb-1 block text-sm font-medium">Mevcut Adet</label><input name="quantityAvailable" type="number" min="0" defaultValue={item.quantityAvailable} className="w-full rounded border px-3 py-2" /></div>
        <div><label className="mb-1 block text-sm font-medium">Durum</label><select name="status" defaultValue={item.status} className="w-full rounded border px-3 py-2">{statuses.map((s) => (<option key={s.id} value={s.key}>{s.label}</option>))}</select></div>
        <div><label className="mb-1 block text-sm font-medium">Konum Notu</label><input name="locationNote" defaultValue={item.locationNote ?? ""} className="w-full rounded border px-3 py-2" /></div>
        <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Açıklama</label><textarea name="description" rows={3} defaultValue={item.description ?? ""} className="w-full rounded border px-3 py-2" /></div>
        <div className="md:col-span-2"><ImageCropUpload initialImagePath={uploadUrl(item.imagePath)} showRemoveOption={Boolean(item.imagePath)} /></div>
        <div className="md:col-span-2 flex gap-2">
          <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">{submitLabel(actor, true)}</button>
          <Link href={cancelHref} className="rounded border px-4 py-2 hover:bg-gray-50">İptal</Link>
        </div>
      </form>
    </div>
  );
}
